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
using Storology.Application.Common.Mappings;
using Storology.Application.Common.Models;
using Storology.Application.Features.Catalog.Dtos;
using Storology.Application.Features.Catalog.Queries.ListMerchantProducts;

namespace Storology.Infrastructure.Persistence.Queries;

public sealed class MerchantCatalogQueryService(StorologyDbContext db) : IMerchantCatalogQueryService
{
    public async Task<MerchantProductsOverviewDto> ListMerchantProductsAsync(ListMerchantProductsQuery query, CancellationToken ct = default)
    {
        var allProducts = await db.Products
            .AsNoTracking()
            .Include(p => p.Variants)
            .Where(p => p.StoreId == query.StoreId && !p.IsDeleted)
            .OrderByDescending(p => p.CreatedAtUtc)
            .ToListAsync(ct);

        var totalProducts = allProducts.Count;
        var publishedCount = allProducts.Count(p => p.IsPublished);
        var totalStock = allProducts.Sum(p => p.Variants.Sum(v => v.AvailableStock));
        var outOfStock = allProducts.Count(p => p.Variants.Sum(v => v.AvailableStock) == 0);

        IEnumerable<Product> filtered = allProducts;
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            filtered = filtered.Where(p =>
                p.Name.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                p.Variants.Any(v => v.Sku.Contains(term, StringComparison.OrdinalIgnoreCase)));
        }

        filtered = query.Status?.ToLowerInvariant() switch
        {
            "published" => filtered.Where(p => p.IsPublished),
            "draft" => filtered.Where(p => !p.IsPublished),
            "out_of_stock" => filtered.Where(p => p.Variants.Sum(v => v.AvailableStock) == 0),
            _ => filtered
        };

        filtered = query.Sort?.ToLowerInvariant() switch
        {
            "price_asc" => filtered.OrderBy(p => p.Variants.Min(v => v.PricePiasters)),
            "price_desc" => filtered.OrderByDescending(p => p.Variants.Min(v => v.PricePiasters)),
            "stock_asc" => filtered.OrderBy(p => p.Variants.Sum(v => v.AvailableStock)),
            _ => filtered.OrderByDescending(p => p.CreatedAtUtc)
        };

        var pagination = new PaginationParams(query.Page, query.PageSize);
        var filteredList = filtered.ToList();
        var filteredCount = filteredList.Count;

        var items = filteredList
            .Skip(pagination.Skip)
            .Take(pagination.PageSize)
            .Select(p =>
            {
                var first = p.Variants.FirstOrDefault();
                return new MerchantProductListItemDto(
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Category,
                    p.PrimaryImageUrl,
                    first?.Sku ?? string.Empty,
                    p.Variants.Count > 0 ? p.Variants.Min(v => v.PricePiasters) : 0,
                    p.Variants.Sum(v => v.AvailableStock),
                    p.Variants.Count,
                    p.IsPublished,
                    p.IsFeatured);
            }).ToList();

        return new MerchantProductsOverviewDto(
            totalProducts,
            publishedCount,
            totalStock,
            outOfStock,
            items,
            new PaginationMeta(pagination.Page, pagination.PageSize, filteredCount));
    }

    public async Task<ProductDetailDto?> GetMerchantProductAsync(Guid storeId, Guid productId, CancellationToken ct = default)
    {
        var p = await db.Products
            .AsNoTracking()
            .Include(x => x.Variants)
            .FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == productId && !x.IsDeleted, ct);

        return p is null ? null : p.ToProductDetailDto();
    }
}
