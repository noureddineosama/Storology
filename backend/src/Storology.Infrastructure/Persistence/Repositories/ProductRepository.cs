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

public sealed class ProductRepository(StorologyDbContext db) : IProductRepository
{
    public Task<Product?> GetByIdWithVariantsAsync(Guid storeId, Guid productId, CancellationToken ct = default) =>
        db.Products
            .Include(x => x.Variants)
            .FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == productId && !x.IsDeleted, ct);

    public async Task<IReadOnlyList<ProductVariant>> GetVariantsByIdsAsync(
        Guid storeId,
        IReadOnlyCollection<Guid> variantIds,
        CancellationToken ct = default)
    {
        return await db.ProductVariants
            .Where(x => x.StoreId == storeId && variantIds.Contains(x.Id))
            .ToListAsync(ct);
    }

    public Task<bool> SkuExistsAsync(Guid storeId, string sku, Guid? excludeVariantId, CancellationToken ct = default) =>
        db.ProductVariants.AnyAsync(
            x => x.StoreId == storeId && x.Sku == sku && (!excludeVariantId.HasValue || x.Id != excludeVariantId.Value),
            ct);

    public void Add(Product product) => db.Products.Add(product);
}
