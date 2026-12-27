using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Inbox;

/// <summary>
/// Idempotent Inbox for external payment callbacks, complementing Wolverine's durable local inbox.
/// Claims the unique business key (Provider, ExternalTransactionId, IsPending, IsSuccess)
/// ONLY AFTER cryptographic signature verification succeeds (D-11).
/// </summary>
public sealed class PaymentCallbackInboxRepository(StorologyDbContext db) : IPaymentCallbackRepository
{
    public async Task<bool> TryClaimVerifiedCallbackAsync(PaymentCallback callback, CancellationToken ct = default)
    {
        var affected = await db.Database.ExecuteSqlAsync(
            $"""
             INSERT INTO payment_callbacks
               ("Id", "StoreId", "PaymentAttemptId", "Provider", "ExternalTransactionId", "IsPending", "IsSuccess", "PayloadSha256", "HmacValid", "Processed", "RawPayloadJson", "ReceivedAtUtc")
             VALUES
               ({callback.Id}, {callback.StoreId}, {callback.PaymentAttemptId}, {callback.Provider}, {callback.ExternalTransactionId}, {callback.IsPending}, {callback.IsSuccess}, {callback.PayloadSha256}, {callback.HmacValid}, {callback.Processed}, {callback.RawPayloadJson}, {callback.ReceivedAtUtc})
             ON CONFLICT ("Provider", "ExternalTransactionId", "IsPending", "IsSuccess") DO NOTHING
             """,
            ct);

        return affected == 1;
    }
}
