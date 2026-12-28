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
using System.Security.Cryptography;
using System.Text;
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Payments.Dtos;

namespace Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;

public sealed record ProcessPaymentCallbackCommand(
    string Provider,
    string RawBodyJson,
    string? SignatureHeaderOrQuery);

public sealed class ProcessPaymentCallbackHandler(
    IPaymentGatewayResolver gatewayResolver,
    IPaymentAttemptRepository attempts,
    IPaymentCallbackRepository callbacks,
    IStorePaymentSettingsRepository paymentSettings,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<ProcessPaymentCallbackResult>> Handle(ProcessPaymentCallbackCommand cmd, CancellationToken ct)
    {
        var gateway = gatewayResolver.ResolveByProviderName(cmd.Provider);
        if (gateway is null)
        {
            return Error.NotFound("payment.unknown_provider", "مزود الدفع غير معروف.");
        }

        // 1. Verify cryptographic signature FIRST (before claiming any deduplication key — D-11)
        var verifiedResult = await gateway.VerifyCallbackAsync(null, cmd.RawBodyJson, cmd.SignatureHeaderOrQuery, ct);
        if (verifiedResult.IsFailure)
        {
            return verifiedResult.Error;
        }

        var v = verifiedResult.Value;
        if (!v.SignatureValid)
        {
            return Error.Unauthorized("payment.invalid_signature", "توقيع إشعار الدفع غير صالح.");
        }

        // 2. Load PaymentAttempt and verify amount, currency, integrationId
        var attempt = await attempts.GetByIdAsync(v.PaymentAttemptId, ct);
        if (attempt is null)
        {
            return Error.NotFound("payment.attempt_not_found", "محاولة الدفع غير موجودة.");
        }

        if (v.AmountPiasters != attempt.AmountPiasters ||
            !string.Equals(v.Currency, attempt.Currency, StringComparison.OrdinalIgnoreCase))
        {
            return Error.Validation("payment.amount_mismatch", "المبلغ أو العملة في إشعار الدفع لا يطابق الطلب.");
        }

        if (!string.IsNullOrWhiteSpace(v.IntegrationId))
        {
            var settings = await paymentSettings.GetByStoreIdAsync(attempt.StoreId, ct);
            if (!string.IsNullOrWhiteSpace(settings?.CardIntegrationId) &&
                !string.Equals(settings.CardIntegrationId, v.IntegrationId, StringComparison.Ordinal))
            {
                return Error.Validation("payment.integration_mismatch", "معرّف التكامل لا يطابق إعدادات المتجر.");
            }
        }

        // 3. Claim state-aware dedup key (Provider, ExternalTransactionId, IsPending, IsSuccess) ONLY AFTER verification
        var now = clock.UtcNow;
        var payloadSha = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(cmd.RawBodyJson)));
        var callback = PaymentCallback.CreateVerified(
            attempt.StoreId,
            attempt.Id,
            v.Provider,
            v.ExternalTransactionId,
            v.IsPending,
            v.IsSuccess,
            payloadSha,
            cmd.RawBodyJson,
            now);

        var claimed = await callbacks.TryClaimVerifiedCallbackAsync(callback, ct);
        if (!claimed)
        {
            // Already processed this exact verified (provider, txn, isPending, isSuccess)
            return new ProcessPaymentCallbackResult(Accepted: true, Duplicate: true, v.IsPending, v.IsSuccess);
        }

        // 4. Pending callbacks are recorded but never block the final outcome or mutate the order
        if (v.IsPending)
        {
            return new ProcessPaymentCallbackResult(Accepted: true, Duplicate: false, IsPending: true, IsSuccess: false);
        }

        // 5. Final outcome -> update attempt & publish domain event through transactional outbox
        if (v.IsSuccess)
        {
            attempt.MarkSucceeded(v.ExternalTransactionId, now);
            await uow.PublishAsync(
                new PaymentSucceededEvent(
                    attempt.StoreId,
                    attempt.OrderId,
                    attempt.Id,
                    v.Provider,
                    v.ExternalTransactionId,
                    v.AmountPiasters,
                    now),
                ct);
        }
        else
        {
            attempt.MarkFailed(v.ExternalTransactionId, v.FailureReason, now);
            await uow.PublishAsync(
                new PaymentFailedEvent(
                    attempt.StoreId,
                    attempt.OrderId,
                    attempt.Id,
                    v.Provider,
                    v.FailureReason,
                    now),
                ct);
        }

        await uow.CommitAsync(ct);
        return new ProcessPaymentCallbackResult(Accepted: true, Duplicate: false, IsPending: false, IsSuccess: v.IsSuccess);
    }
}
