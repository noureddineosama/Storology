using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class IdempotencyRepository(StorologyDbContext db) : IIdempotencyRepository
{
    public Task<IdempotencyRecord?> GetAsync(Guid storeId, string scope, string key, CancellationToken ct = default) =>
        db.IdempotencyRecords.FirstOrDefaultAsync(
            x => x.StoreId == storeId && x.Scope == scope && x.Key == key,
            ct);

    public void Add(IdempotencyRecord record) => db.IdempotencyRecords.Add(record);
}
