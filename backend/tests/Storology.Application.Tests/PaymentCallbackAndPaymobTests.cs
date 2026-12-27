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
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NSubstitute;
using Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;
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
}
