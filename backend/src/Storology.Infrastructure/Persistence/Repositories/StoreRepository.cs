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
