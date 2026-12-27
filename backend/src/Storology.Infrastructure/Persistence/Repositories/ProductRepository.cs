using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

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
