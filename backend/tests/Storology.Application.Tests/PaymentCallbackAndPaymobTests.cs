using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NSubstitute;
using Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;
using Storology.Application.Features.Payments.Commands.UpdatePaymentSettings;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Infrastructure.Options;
using Storology.Infrastructure.Payments;
using Xunit;

namespace Storology.Application.Tests;

public sealed class PaymentCallbackAndPaymobTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task PaymobHmacSha512_ValidatesDocumented20Fields_AndRejectsTamperedAmount()
    {
        const string hmacSecret = "TEST_PAYMOB_HMAC_SECRET_KEY";
        var attemptId = Guid.CreateVersion7();

        var callbackObj = new
        {
            type = "TRANSACTION",
            obj = new
            {
                id = 987654321,
                pending = false,
                amount_cents = 76000,
                success = true,
                is_auth = false,
                is_capture = false,
                is_standalone_payment = true,
                is_voided = false,
                is_refunded = false,
                is_3d_secure = true,
                integration_id = 456789,
                has_parent_transaction = false,
                order = new { id = 112233, merchant_order_id = attemptId.ToString("N") },
                created_at = "2026-12-27T12:00:00.000000",
                currency = "EGP",
                error_occured = false,
                owner = 1001,
                source_data = new { pan = "2346", sub_type = "MasterCard", type = "card" },
                data = new { message = "Approved" }
            }
        };

        var rawJson = JsonSerializer.Serialize(callbackObj);
        using var doc = JsonDocument.Parse(rawJson);
        var concat = PaymobPaymentGateway.BuildPaymobHmacConcatenation(doc.RootElement.GetProperty("obj"));
        var validHmac = PaymobPaymentGateway.ComputeHmacSha512Hex(hmacSecret, concat);

        var services = new ServiceCollection();
        services.AddScoped(_ => Substitute.For<IPaymentAttemptRepository>());
        using var sp = services.BuildServiceProvider();
        var scopeFactory = sp.GetRequiredService<IServiceScopeFactory>();
        var opts = Microsoft.Extensions.Options.Options.Create(new PaymobOptions { HmacSecret = hmacSecret });
        using var http = new HttpClient();
        var gateway = new PaymobPaymentGateway(http, scopeFactory, opts);

        var ok = await gateway.VerifyCallbackAsync(null, rawJson, validHmac, TestContext.Current.CancellationToken);
        Assert.True(ok.IsSuccess);
        Assert.True(ok.Value.SignatureValid);
        Assert.Equal(attemptId, ok.Value.PaymentAttemptId);
        Assert.Equal("987654321", ok.Value.ExternalTransactionId);
        Assert.Equal(76_000, ok.Value.AmountPiasters);
        Assert.Equal("EGP", ok.Value.Currency);
        Assert.Equal("456789", ok.Value.IntegrationId);
        Assert.True(ok.Value.IsSuccess);
        Assert.False(ok.Value.IsPending);

        // Tampering amount_cents with same HMAC MUST fail signature check
        var tamperedJson = rawJson.Replace("76000", "100", StringComparison.Ordinal);
        var bad = await gateway.VerifyCallbackAsync(null, tamperedJson, validHmac, TestContext.Current.CancellationToken);
        Assert.True(bad.IsSuccess);
        Assert.False(bad.Value.SignatureValid);
    }

    [Fact]
    public async Task ProcessPaymentCallback_DoesNotClaimDedupKey_WhenSignatureInvalid()
    {
        var resolver = Substitute.For<IPaymentGatewayResolver>();
        var gateway = Substitute.For<IPaymentGateway>();
        var attempts = Substitute.For<IPaymentAttemptRepository>();
        var callbacks = Substitute.For<IPaymentCallbackRepository>();
        var settings = Substitute.For<IStorePaymentSettingsRepository>();
        var uow = Substitute.For<IUnitOfWork>();
        var clock = Substitute.For<IClock>();
        clock.UtcNow.Returns(Now);

        resolver.ResolveByProviderName("Paymob").Returns(gateway);
        gateway.VerifyCallbackAsync(null, Arg.Any<string>(), "forged", Arg.Any<CancellationToken>())
            .Returns(Result.Success(new PaymentCallbackVerificationResult(false, "Paymob", Guid.Empty, "", 0, "EGP", null, false, false, "bad")));

        var handler = new ProcessPaymentCallbackHandler(resolver, attempts, callbacks, settings, uow, clock);
        var res = await handler.Handle(new ProcessPaymentCallbackCommand("Paymob", "{}", "forged"), TestContext.Current.CancellationToken);

        Assert.True(res.IsFailure);
        Assert.Equal("payment.invalid_signature", res.Error.Code);
        await callbacks.DidNotReceive().TryClaimVerifiedCallbackAsync(Arg.Any<PaymentCallback>(), Arg.Any<CancellationToken>());
        await uow.DidNotReceive().CommitAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task UpdatePaymentSettings_RejectsLivePaymobKeys_AndAcceptsTestModeKeys()
    {
        var repo = Substitute.For<IStorePaymentSettingsRepository>();
        var protector = Substitute.For<ISecretProtector>();
        protector.Protect(Arg.Any<string>()).Returns(ci => $"ENC:{ci.Arg<string>()}");
        var uow = Substitute.For<IUnitOfWork>();
        var clock = Substitute.For<IClock>();
        clock.UtcNow.Returns(Now);
        var storeId = Guid.CreateVersion7();

        var handler = new UpdatePaymentSettingsHandler(repo, protector, uow, clock);

        // Live Public Key MUST be rejected
        var livePk = await handler.Handle(
            new UpdatePaymentSettingsCommand(storeId, true, "egy_pk_live_123", "egy_sk_test_456", "hmac", "456789", false, true, "http://127.0.0.1:7100"),
            TestContext.Current.CancellationToken);
        Assert.True(livePk.IsFailure);
        Assert.Equal("paymob.test_mode_only", livePk.Error.Code);

        // Live Secret Key MUST be rejected
        var liveSk = await handler.Handle(
            new UpdatePaymentSettingsCommand(storeId, true, "egy_pk_test_123", "egy_sk_live_456", "hmac", "456789", false, true, "http://127.0.0.1:7100"),
            TestContext.Current.CancellationToken);
        Assert.True(liveSk.IsFailure);
        Assert.Equal("paymob.test_mode_only", liveSk.Error.Code);

        // Valid Test Mode keys MUST succeed and return full webhook URL
        var ok = await handler.Handle(
            new UpdatePaymentSettingsCommand(storeId, true, "egy_pk_test_123", "egy_sk_test_456", "hmac_secret", "456789", false, true, "http://127.0.0.1:7100"),
            TestContext.Current.CancellationToken);
        Assert.True(ok.IsSuccess);
        Assert.Equal("http://127.0.0.1:7100/api/webhooks/paymob", ok.Value.WebhookUrl);
        Assert.True(ok.Value.HasSecretKey);
        Assert.True(ok.Value.HasHmacSecret);
    }

    [Fact]
    public async Task PaymobCreateSession_EnforcesTestMode_AndBuildsUnifiedCheckoutUrl()
    {
        var storeId = Guid.CreateVersion7();
        var orderId = Guid.CreateVersion7();
        var attemptId = Guid.CreateVersion7();

        var settingsRepo = Substitute.For<IStorePaymentSettingsRepository>();
        var protector = Substitute.For<ISecretProtector>();
        var services = new ServiceCollection();
        services.AddScoped(_ => settingsRepo);
        services.AddScoped(_ => protector);
        using var sp = services.BuildServiceProvider();
        var scopeFactory = sp.GetRequiredService<IServiceScopeFactory>();

        // 1. Live keys blocked at gateway level
        var liveOpts = Microsoft.Extensions.Options.Options.Create(new PaymobOptions
        {
            BaseUrl = "https://accept.paymob.com",
            PublicKey = "egy_pk_live_abc",
            SecretKey = "egy_sk_live_xyz",
            CardIntegrationId = "456789"
        });
        using var dummyHttp = new HttpClient();
        var liveGateway = new PaymobPaymentGateway(dummyHttp, scopeFactory, liveOpts);
        var blocked = await liveGateway.CreatePaymentSessionAsync(
            new PaymentGatewaySessionRequest(storeId, orderId, attemptId, "ST-1001", 35000, "EGP", "أحمد سامي", "01000000001", "a@b.com", "bayt-elqotn", "http://127.0.0.1:7200/store/bayt-elqotn/payment", "http://127.0.0.1:7100/api/webhooks/paymob"),
            TestContext.Current.CancellationToken);
        Assert.True(blocked.IsFailure);
        Assert.Equal("paymob.test_mode_only", blocked.Error.Code);

        // 2. Test keys call /v1/intention/ with normalized +20 phone and return unifiedcheckout URL
        string? capturedBody = null;
        string? capturedAuth = null;
        var stubHandler = new StubHttpMessageHandler(async (req, ct) =>
        {
            capturedAuth = req.Headers.Authorization?.ToString();
            capturedBody = req.Content is null ? null : await req.Content.ReadAsStringAsync(ct);
            return new HttpResponseMessage(HttpStatusCode.Created)
            {
                Content = new StringContent("{\"id\":\"pi_test_999\",\"client_secret\":\"egy_csk_test_secret\"}", Encoding.UTF8, "application/json")
            };
        });

        var testOpts = Microsoft.Extensions.Options.Options.Create(new PaymobOptions
        {
            BaseUrl = "https://accept.paymob.com",
            PublicKey = "egy_pk_test_abc",
            SecretKey = "egy_sk_test_xyz",
            CardIntegrationId = "456789"
        });
        using var mockedHttp = new HttpClient(stubHandler);
        var testGateway = new PaymobPaymentGateway(mockedHttp, scopeFactory, testOpts);
        var res = await testGateway.CreatePaymentSessionAsync(
            new PaymentGatewaySessionRequest(storeId, orderId, attemptId, "ST-1001", 35000, "EGP", "أحمد سامي", "01000000001", "a@b.com", "bayt-elqotn", "http://127.0.0.1:7200/store/bayt-elqotn/payment", "http://127.0.0.1:7100/api/webhooks/paymob"),
            TestContext.Current.CancellationToken);

        Assert.True(res.IsSuccess);
        Assert.Equal("Token egy_sk_test_xyz", capturedAuth);
        Assert.NotNull(capturedBody);
        using var reqDoc = JsonDocument.Parse(capturedBody!);
        Assert.Equal("+201000000001", reqDoc.RootElement.GetProperty("billing_data").GetProperty("phone_number").GetString());
        Assert.Contains("https://accept.paymob.com/unifiedcheckout/?publicKey=egy_pk_test_abc&clientSecret=egy_csk_test_secret", res.Value.CheckoutUrl);
    }

    private sealed class StubHttpMessageHandler(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> handler) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => handler(request, cancellationToken);
    }
}
