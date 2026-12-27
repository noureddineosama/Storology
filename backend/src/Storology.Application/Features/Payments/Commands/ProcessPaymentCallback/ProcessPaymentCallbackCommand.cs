using System.Security.Cryptography;
using System.Text;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;
using Storology.Domain.Entities;
using Storology.Domain.Events;

namespace Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;

public sealed record ProcessPaymentCallbackCommand(
    string Provider,
    string RawBodyJson,
    string? SignatureHeaderOrQuery);

public sealed record ProcessPaymentCallbackResult(
    bool Accepted,
    bool Duplicate,
    bool IsPending,
    bool IsSuccess);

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
            return Error.NotFound("payment.unknown_provider", "ظ…ط²ظˆط¯ ط§ظ„ط¯ظپط¹ ط؛ظٹط± ظ…ط¹ط±ظˆظپ.");
        }

        // 1. Verify cryptographic signature FIRST (before claiming any deduplication key â€” D-11)
        var verifiedResult = await gateway.VerifyCallbackAsync(null, cmd.RawBodyJson, cmd.SignatureHeaderOrQuery, ct);
        if (verifiedResult.IsFailure)
        {
            return verifiedResult.Error;
        }

        var v = verifiedResult.Value;
        if (!v.SignatureValid)
        {
            return Error.Unauthorized("payment.invalid_signature", "طھظˆظ‚ظٹط¹ ط¥ط´ط¹ط§ط± ط§ظ„ط¯ظپط¹ ط؛ظٹط± طµط§ظ„ط­.");
        }

        // 2. Load PaymentAttempt and verify amount, currency, integrationId
        var attempt = await attempts.GetByIdAsync(v.PaymentAttemptId, ct);
        if (attempt is null)
        {
            return Error.NotFound("payment.attempt_not_found", "ظ…ط­ط§ظˆظ„ط© ط§ظ„ط¯ظپط¹ ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط©.");
        }

        if (v.AmountPiasters != attempt.AmountPiasters ||
            !string.Equals(v.Currency, attempt.Currency, StringComparison.OrdinalIgnoreCase))
        {
            return Error.Validation("payment.amount_mismatch", "ط§ظ„ظ…ط¨ظ„ط؛ ط£ظˆ ط§ظ„ط¹ظ…ظ„ط© ظپظٹ ط¥ط´ط¹ط§ط± ط§ظ„ط¯ظپط¹ ظ„ط§ ظٹط·ط§ط¨ظ‚ ط§ظ„ط·ظ„ط¨.");
        }

        if (!string.IsNullOrWhiteSpace(v.IntegrationId))
        {
            var settings = await paymentSettings.GetByStoreIdAsync(attempt.StoreId, ct);
            if (!string.IsNullOrWhiteSpace(settings?.CardIntegrationId) &&
                !string.Equals(settings.CardIntegrationId, v.IntegrationId, StringComparison.Ordinal))
            {
                return Error.Validation("payment.integration_mismatch", "ظ…ط¹ط±ظ‘ظپ ط§ظ„طھظƒط§ظ…ظ„ ظ„ط§ ظٹط·ط§ط¨ظ‚ ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…طھط¬ط±.");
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
