using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;
using Storology.Domain.Enums;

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
