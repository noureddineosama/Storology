using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Common;
using Storology.Infrastructure.Options;

namespace Storology.Infrastructure.Payments;

/// <summary>
/// Paymob Egypt Test Mode adapter using the Intention API, Unified Checkout,
/// documented 20-field SHA-512 HMAC verification, and Transaction Inquiry API.
/// Plugs behind IPaymentGateway with zero changes to Domain or Application.
/// </summary>
public sealed class PaymobPaymentGateway(
    HttpClient httpClient,
    IServiceScopeFactory scopeFactory,
    IOptions<PaymobOptions> options) : IPaymentGateway
{
    public const string Name = "Paymob";
    public string ProviderName => Name;

    public async Task<Result<PaymentGatewaySessionResult>> CreatePaymentSessionAsync(
        PaymentGatewaySessionRequest request,
        CancellationToken ct = default)
    {
        var creds = await ResolveCredentialsAsync(request.StoreId, ct);
        if (string.IsNullOrWhiteSpace(creds.PublicKey) ||
            string.IsNullOrWhiteSpace(creds.SecretKey) ||
            string.IsNullOrWhiteSpace(creds.CardIntegrationId))
        {
            return Error.Validation("paymob.not_configured", "مفاتيح Paymob غير مكتملة في إعدادات الدفع.");
        }

        // Defense-in-depth: strictly enforce Test Mode Only keys
        if (!creds.PublicKey.StartsWith("egy_pk_test_", StringComparison.OrdinalIgnoreCase) ||
            !creds.SecretKey.StartsWith("egy_sk_test_", StringComparison.OrdinalIgnoreCase))
        {
            return Error.Validation("paymob.test_mode_only", "النظام يعمل في وضع الاختبار فقط (Paymob Test Mode) ولا يقبل مفاتيح البث المباشر.");
        }

        if (!int.TryParse(creds.CardIntegrationId, NumberStyles.Integer, CultureInfo.InvariantCulture, out var integrationId) || integrationId <= 0)
        {
            return Error.Validation("paymob.invalid_integration_id", "معرّف التكامل (Card Integration ID) يجب أن يكون رقمًا صحيحًا.");
        }

        var nameParts = request.CustomerName.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
        var firstName = nameParts.Length > 0 ? nameParts[0] : "Customer";
        var lastName = nameParts.Length > 1 ? nameParts[1] : "Storology";
        var normalizedPhone = NormalizeEgyptPhone(request.CustomerPhone);

        var body = new
        {
            amount = request.AmountPiasters,
            currency = request.Currency,
            payment_methods = new[] { integrationId },
            special_reference = request.PaymentAttemptId.ToString("N"),
            notification_url = request.NotificationUrl,
            redirection_url = request.RedirectUrl,
            billing_data = new
            {
                first_name = firstName,
                last_name = lastName,
                phone_number = normalizedPhone,
                email = string.IsNullOrWhiteSpace(request.CustomerEmail) ? "customer@storology.local" : request.CustomerEmail,
                country = "EG",
                city = "Cairo",
                street = "NA",
                building = "NA",
                floor = "NA",
                apartment = "NA"
            }
        };

        var baseUrl = options.Value.BaseUrl.TrimEnd('/');
        using var httpReq = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/v1/intention/")
        {
            Content = JsonContent.Create(body)
        };
        httpReq.Headers.Authorization = new AuthenticationHeaderValue("Token", creds.SecretKey);

        using var resp = await httpClient.SendAsync(httpReq, ct);
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync(ct);
            var snippet = errBody.Length > 200 ? errBody[..200] : errBody;
            return Error.Failure("paymob.intention_failed", $"فشل إنشاء جلسة الدفع لدى Paymob (HTTP {(int)resp.StatusCode}): {snippet}");
        }

        using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var root = doc.RootElement;
        var intentionId = root.TryGetProperty("id", out var idEl) ? idEl.ToString() : string.Empty;
        var clientSecret = root.TryGetProperty("client_secret", out var csEl) ? csEl.GetString() : null;

        if (string.IsNullOrWhiteSpace(clientSecret))
        {
            return Error.Failure("paymob.invalid_response", "استجابة Paymob لا تحتوي على client_secret.");
        }

        var checkoutUrl = $"{baseUrl}/unifiedcheckout/?publicKey={Uri.EscapeDataString(creds.PublicKey)}&clientSecret={Uri.EscapeDataString(clientSecret)}";
        return new PaymentGatewaySessionResult(ProviderName, intentionId, checkoutUrl, IsFakeGateway: false);
    }

    public async Task<Result<PaymentCallbackVerificationResult>> VerifyCallbackAsync(
        Guid? storeIdHint,
        string rawBodyJson,
        string? signatureHeaderOrQuery,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(signatureHeaderOrQuery))
        {
            return InvalidSignature();
        }

        JsonDocument doc;
        try
        {
            doc = JsonDocument.Parse(rawBodyJson);
        }
        catch
        {
            return Error.Validation("paymob.invalid_json", "بيانات إشعار Paymob غير صالحة.");
        }

        using (doc)
        {
            var root = doc.RootElement;
            var obj = root.TryGetProperty("obj", out var objEl) && objEl.ValueKind == JsonValueKind.Object
                ? objEl
                : root;

            var merchantOrderIdRaw = GetNestedString(obj, "order", "merchant_order_id")
                ?? GetString(obj, "special_reference");

            if (!Guid.TryParse(merchantOrderIdRaw, out var paymentAttemptId))
            {
                return Error.Validation("paymob.missing_reference", "مرجع محاولة الدفع غير موجود في إشعار Paymob.");
            }

            var resolvedStoreId = storeIdHint;
            if (!resolvedStoreId.HasValue)
            {
                using var scope = scopeFactory.CreateScope();
                var attempts = scope.ServiceProvider.GetRequiredService<IPaymentAttemptRepository>();
                var attempt = await attempts.GetByIdAsync(paymentAttemptId, ct);
                resolvedStoreId = attempt?.StoreId;
            }

            var creds = resolvedStoreId.HasValue
                ? await ResolveCredentialsAsync(resolvedStoreId.Value, ct)
                : (options.Value.PublicKey, options.Value.SecretKey, options.Value.HmacSecret, options.Value.CardIntegrationId);

            if (string.IsNullOrWhiteSpace(creds.HmacSecret))
            {
                return InvalidSignature();
            }

            var concatenated = BuildPaymobHmacConcatenation(obj);
            var expectedHmac = ComputeHmacSha512Hex(creds.HmacSecret, concatenated);
            var actualBytes = Encoding.UTF8.GetBytes(signatureHeaderOrQuery.Trim().ToLowerInvariant());
            var expectedBytes = Encoding.UTF8.GetBytes(expectedHmac);

            if (actualBytes.Length != expectedBytes.Length ||
                !CryptographicOperations.FixedTimeEquals(actualBytes, expectedBytes))
            {
                return InvalidSignature();
            }

            var txnId = GetString(obj, "id") ?? string.Empty;
            var amountCents = GetLong(obj, "amount_cents");
            var currency = GetString(obj, "currency") ?? "EGP";
            var integrationId = GetString(obj, "integration_id");
            var isPending = GetBool(obj, "pending");
            var isSuccess = GetBool(obj, "success");
            var reason = GetNestedString(obj, "data", "message");

            return new PaymentCallbackVerificationResult(
                SignatureValid: true,
                Provider: ProviderName,
                PaymentAttemptId: paymentAttemptId,
                ExternalTransactionId: txnId,
                AmountPiasters: amountCents,
                Currency: currency,
                IntegrationId: integrationId,
                IsPending: isPending,
                IsSuccess: isSuccess,
                FailureReason: isSuccess ? null : reason);
        }
    }

    public async Task<Result<PaymentInquiryResult>> InquireAttemptAsync(
        Guid storeId,
        Guid paymentAttemptId,
        string? externalTransactionId,
        CancellationToken ct = default)
    {
        var creds = await ResolveCredentialsAsync(storeId, ct);
        if (string.IsNullOrWhiteSpace(creds.SecretKey))
        {
            return new PaymentInquiryResult(false, null, 0, "EGP", IsPending: true, IsSuccess: false, null);
        }

        var baseUrl = options.Value.BaseUrl.TrimEnd('/');
        using var req = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/api/ecommerce/orders/transaction_inquiry")
        {
            Content = JsonContent.Create(new { merchant_order_id = paymentAttemptId.ToString("N") })
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Token", creds.SecretKey);

        using var resp = await httpClient.SendAsync(req, ct);
        if (!resp.IsSuccessStatusCode)
        {
            return new PaymentInquiryResult(false, null, 0, "EGP", IsPending: true, IsSuccess: false, null);
        }

        using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var root = doc.RootElement;
        var txnId = GetString(root, "id");
        if (string.IsNullOrWhiteSpace(txnId))
        {
            return new PaymentInquiryResult(false, null, 0, "EGP", IsPending: true, IsSuccess: false, null);
        }

        return new PaymentInquiryResult(
            Found: true,
            ExternalTransactionId: txnId,
            AmountPiasters: GetLong(root, "amount_cents"),
            Currency: GetString(root, "currency") ?? "EGP",
            IsPending: GetBool(root, "pending"),
            IsSuccess: GetBool(root, "success"),
            FailureReason: GetNestedString(root, "data", "message"));
    }

    /// <summary>
    /// Documented Paymob Egypt HMAC-SHA512 field concatenation (20 fields in strict alphabetical key order).
    /// </summary>
    public static string BuildPaymobHmacConcatenation(JsonElement obj)
    {
        var fields = new[]
        {
            GetRawScalar(obj, "amount_cents"),
            GetRawScalar(obj, "created_at"),
            GetRawScalar(obj, "currency"),
            GetRawScalar(obj, "error_occured"),
            GetRawScalar(obj, "has_parent_transaction"),
            GetRawScalar(obj, "id"),
            GetRawScalar(obj, "integration_id"),
            GetRawScalar(obj, "is_3d_secure"),
            GetRawScalar(obj, "is_auth"),
            GetRawScalar(obj, "is_capture"),
            GetRawScalar(obj, "is_refunded"),
            GetRawScalar(obj, "is_standalone_payment"),
            GetRawScalar(obj, "is_voided"),
            GetNestedRawScalar(obj, "order", "id"),
            GetRawScalar(obj, "owner"),
            GetRawScalar(obj, "pending"),
            GetNestedRawScalar(obj, "source_data", "pan"),
            GetNestedRawScalar(obj, "source_data", "sub_type"),
            GetNestedRawScalar(obj, "source_data", "type"),
            GetRawScalar(obj, "success")
        };

        return string.Concat(fields);
    }

    public static string ComputeHmacSha512Hex(string hmacSecret, string concatenated)
    {
        var hash = HMACSHA512.HashData(Encoding.UTF8.GetBytes(hmacSecret), Encoding.UTF8.GetBytes(concatenated));
        return Convert.ToHexStringLower(hash);
    }

    private async Task<(string? PublicKey, string? SecretKey, string? HmacSecret, string? CardIntegrationId)> ResolveCredentialsAsync(
        Guid storeId,
        CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IStorePaymentSettingsRepository>();
        var protector = scope.ServiceProvider.GetRequiredService<ISecretProtector>();
        var settings = await repo.GetByStoreIdAsync(storeId, ct);

        var publicKey = !string.IsNullOrWhiteSpace(settings?.PublicKey) ? settings.PublicKey : options.Value.PublicKey;
        var secretKey = !string.IsNullOrWhiteSpace(settings?.SecretKeyEncrypted)
            ? protector.Unprotect(settings.SecretKeyEncrypted)
            : options.Value.SecretKey;
        var hmacSecret = !string.IsNullOrWhiteSpace(settings?.HmacSecretEncrypted)
            ? protector.Unprotect(settings.HmacSecretEncrypted)
            : options.Value.HmacSecret;
        var integrationId = !string.IsNullOrWhiteSpace(settings?.CardIntegrationId)
            ? settings.CardIntegrationId
            : options.Value.CardIntegrationId;

        return (publicKey, secretKey, hmacSecret, integrationId);
    }

    private static string GetRawScalar(JsonElement el, string prop)
    {
        if (!el.TryGetProperty(prop, out var val)) return string.Empty;
        return val.ValueKind switch
        {
            JsonValueKind.True => "true",
            JsonValueKind.False => "false",
            JsonValueKind.Null or JsonValueKind.Undefined => string.Empty,
            JsonValueKind.String => val.GetString() ?? string.Empty,
            _ => val.GetRawText()
        };
    }

    private static string GetNestedRawScalar(JsonElement el, string parent, string child) =>
        el.TryGetProperty(parent, out var p) && p.ValueKind == JsonValueKind.Object
            ? GetRawScalar(p, child)
            : string.Empty;

    private static string? GetString(JsonElement el, string prop)
    {
        var s = GetRawScalar(el, prop);
        return string.IsNullOrEmpty(s) ? null : s;
    }

    private static string? GetNestedString(JsonElement el, string parent, string child)
    {
        var s = GetNestedRawScalar(el, parent, child);
        return string.IsNullOrEmpty(s) ? null : s;
    }

    private static long GetLong(JsonElement el, string prop) =>
        el.TryGetProperty(prop, out var val) && val.ValueKind == JsonValueKind.Number && val.TryGetInt64(out var n)
            ? n
            : long.TryParse(GetRawScalar(el, prop), NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed) ? parsed : 0;

    private static bool GetBool(JsonElement el, string prop) =>
        el.TryGetProperty(prop, out var val) && (val.ValueKind == JsonValueKind.True ||
            string.Equals(GetRawScalar(el, prop), "true", StringComparison.OrdinalIgnoreCase));

    private static string NormalizeEgyptPhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return "+201000000000";
        var cleaned = phone.Trim();
        if (cleaned.StartsWith("+20", StringComparison.Ordinal)) return cleaned;
        if (cleaned.StartsWith("01", StringComparison.Ordinal) && cleaned.Length == 11)
        {
            return $"+2{cleaned}";
        }
        return cleaned;
    }

    private static PaymentCallbackVerificationResult InvalidSignature() =>
        new(false, Name, Guid.Empty, string.Empty, 0, "EGP", null, false, false, "Invalid Paymob HMAC-SHA512 signature");
}
