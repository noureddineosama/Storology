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

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class PaymentAttemptRepository(StorologyDbContext db) : IPaymentAttemptRepository
{
    public Task<PaymentAttempt?> GetByIdAsync(Guid attemptId, CancellationToken ct = default) =>
        db.PaymentAttempts.FirstOrDefaultAsync(x => x.Id == attemptId, ct);

    public async Task<IReadOnlyList<PaymentAttempt>> GetStalePendingAsync(DateTimeOffset olderThanUtc, int batchSize, CancellationToken ct = default) =>
        await db.PaymentAttempts
            .Where(x => x.Status == PaymentAttemptStatus.Pending && x.CreatedAtUtc <= olderThanUtc)
            .OrderBy(x => x.CreatedAtUtc)
            .Take(batchSize)
            .ToListAsync(ct);

    public void Add(PaymentAttempt attempt) => db.PaymentAttempts.Add(attempt);
}
