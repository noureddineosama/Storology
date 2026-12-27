using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class StoreRepository(StorologyDbContext db) : IStoreRepository
{
    public Task<Store?> GetByIdAsync(Guid storeId, CancellationToken ct = default) =>
        db.Stores.FirstOrDefaultAsync(x => x.Id == storeId, ct);

    public Task<Store?> GetByMerchantIdAsync(Guid merchantId, CancellationToken ct = default) =>
        db.Stores.FirstOrDefaultAsync(x => x.MerchantId == merchantId, ct);

    public Task<Store?> GetBySlugAsync(string slug, CancellationToken ct = default) =>
        db.Stores.FirstOrDefaultAsync(x => x.Slug == slug, ct);

    public Task<bool> SlugExistsAsync(string slug, Guid? excludeStoreId, CancellationToken ct = default) =>
        db.Stores.AnyAsync(x => x.Slug == slug && (!excludeStoreId.HasValue || x.Id != excludeStoreId.Value), ct);

    public void Add(Store store) => db.Stores.Add(store);
}
