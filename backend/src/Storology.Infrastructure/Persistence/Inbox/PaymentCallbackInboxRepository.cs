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
using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;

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
