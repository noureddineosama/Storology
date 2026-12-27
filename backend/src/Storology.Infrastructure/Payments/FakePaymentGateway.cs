using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;
using Storology.Infrastructure.Options;

namespace Storology.Infrastructure.Payments;

public sealed record FakeCallbackPayload(
    Guid PaymentAttemptId,
    string ExternalTransactionId,
    long AmountPiasters,
    string Currency,
    bool IsPending,
    bool IsSuccess,
    string? FailureReason);

/// <summary>
/// Development-only payment gateway that sends HMAC-SHA512 signed server callbacks
/// through the exact same verification, deduplication, inbox, and outbox pipeline as real Paymob.
/// </summary>
public sealed class FakePaymentGateway(IOptions<SecurityOptions> securityOptions) : IPaymentGateway
{
    public const string Name = "Fake";
    private readonly ConcurrentDictionary<Guid, FakeCallbackPayload> _recordedOutcomes = new();

    public string ProviderName => Name;

    private string HmacSecret => string.IsNullOrWhiteSpace(securityOptions.Value.FakeGatewayHmacSecret)
        ? "dev-only-fake-gateway-hmac-secret-key-storology!"
        : securityOptions.Value.FakeGatewayHmacSecret;

    public Task<Result<PaymentGatewaySessionResult>> CreatePaymentSessionAsync(
        PaymentGatewaySessionRequest request,
        CancellationToken ct = default)
    {
        var intentionId = $"fake_int_{request.PaymentAttemptId:N}";
        var separator = request.RedirectUrl.Contains('?', StringComparison.Ordinal) ? "&" : "?";
        var checkoutUrl = $"{request.RedirectUrl}{separator}mode=fake";

        return Task.FromResult(Result.Success(new PaymentGatewaySessionResult(
            ProviderName,
            intentionId,
            checkoutUrl,
            IsFakeGateway: true)));
    }

    public string SignPayload(string rawBodyJson)
    {
        var key = Encoding.UTF8.GetBytes(HmacSecret);
        var hash = HMACSHA512.HashData(key, Encoding.UTF8.GetBytes(rawBodyJson));
        return Convert.ToHexStringLower(hash);
    }

    public void RecordOutcomeForInquiry(FakeCallbackPayload payload)
    {
        _recordedOutcomes[payload.PaymentAttemptId] = payload;
    }

    public Task<Result<PaymentCallbackVerificationResult>> VerifyCallbackAsync(
        Guid? storeIdHint,
        string rawBodyJson,
        string? signatureHeaderOrQuery,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(signatureHeaderOrQuery))
        {
            return Task.FromResult(Result.Success(InvalidSignature()));
        }

        var expected = SignPayload(rawBodyJson);
        var actualBytes = Encoding.UTF8.GetBytes(signatureHeaderOrQuery.Trim().ToLowerInvariant());
        var expectedBytes = Encoding.UTF8.GetBytes(expected);

        if (actualBytes.Length != expectedBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(actualBytes, expectedBytes))
        {
            return Task.FromResult(Result.Success(InvalidSignature()));
        }

        FakeCallbackPayload? payload;
        try
        {
            payload = JsonSerializer.Deserialize<FakeCallbackPayload>(
                rawBodyJson,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        }
        catch
        {
            return Task.FromResult(Result.Failure<PaymentCallbackVerificationResult>(
                Error.Validation("payment.invalid_payload", "ط¨ظٹط§ظ†ط§طھ ط¥ط´ط¹ط§ط± ط§ظ„ط¯ظپط¹ ط؛ظٹط± طµط§ظ„ط­ط©.")));
        }

        if (payload is null || payload.PaymentAttemptId == Guid.Empty || string.IsNullOrWhiteSpace(payload.ExternalTransactionId))
        {
            return Task.FromResult(Result.Failure<PaymentCallbackVerificationResult>(
                Error.Validation("payment.invalid_payload", "ط­ظ‚ظˆظ„ ط¥ط´ط¹ط§ط± ط§ظ„ط¯ظپط¹ ط§ظ„ظ…ط·ظ„ظˆط¨ط© ط؛ظٹط± ظ…ظƒطھظ…ظ„ط©.")));
        }

        _recordedOutcomes[payload.PaymentAttemptId] = payload;

        return Task.FromResult(Result.Success(new PaymentCallbackVerificationResult(
            SignatureValid: true,
            Provider: ProviderName,
            PaymentAttemptId: payload.PaymentAttemptId,
            ExternalTransactionId: payload.ExternalTransactionId,
            AmountPiasters: payload.AmountPiasters,
            Currency: payload.Currency,
            IntegrationId: null,
            IsPending: payload.IsPending,
            IsSuccess: payload.IsSuccess,
            FailureReason: payload.FailureReason)));
    }

    public Task<Result<PaymentInquiryResult>> InquireAttemptAsync(
        Guid storeId,
        Guid paymentAttemptId,
        string? externalTransactionId,
        CancellationToken ct = default)
    {
        if (_recordedOutcomes.TryGetValue(paymentAttemptId, out var payload))
        {
            return Task.FromResult(Result.Success(new PaymentInquiryResult(
                Found: true,
                ExternalTransactionId: payload.ExternalTransactionId,
                AmountPiasters: payload.AmountPiasters,
                Currency: payload.Currency,
                IsPending: payload.IsPending,
                IsSuccess: payload.IsSuccess,
                FailureReason: payload.FailureReason)));
        }

        return Task.FromResult(Result.Success(new PaymentInquiryResult(
            Found: false, null, 0, "EGP", IsPending: true, IsSuccess: false, null)));
    }

    private static PaymentCallbackVerificationResult InvalidSignature() =>
        new(false, Name, Guid.Empty, string.Empty, 0, "EGP", null, false, false, "Invalid HMAC-SHA512 signature");
}

public sealed class PaymentGatewayResolver(
    IEnumerable<IPaymentGateway> gateways,
    IStorePaymentSettingsRepository paymentSettings,
    IHostEnvironment environment) : IPaymentGatewayResolver
{
    public async Task<IPaymentGateway> ResolveForStoreAsync(Guid storeId, CancellationToken ct = default)
    {
        var settings = await paymentSettings.GetByStoreIdAsync(storeId, ct);
        if (environment.IsDevelopment() && (settings is null || settings.UseFakeGateway))
        {
            var fake = ResolveByProviderName(FakePaymentGateway.Name);
            if (fake is not null)
            {
                return fake;
            }
        }

        return ResolveByProviderName("Paymob")
            ?? ResolveByProviderName(FakePaymentGateway.Name)
            ?? throw new InvalidOperationException("No payment gateway registered.");
    }

    public IPaymentGateway? ResolveByProviderName(string providerName)
    {
        if (string.Equals(providerName, FakePaymentGateway.Name, StringComparison.OrdinalIgnoreCase) &&
            !environment.IsDevelopment())
        {
            return null;
        }

        return gateways.FirstOrDefault(g => string.Equals(g.ProviderName, providerName, StringComparison.OrdinalIgnoreCase));
    }
}
