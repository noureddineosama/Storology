using Storology.Application.Features.Catalog.Commands.CreateProduct;
using Storology.Common;

namespace Storology.Application.Features.Catalog.Queries.ListMerchantProducts;

public sealed record ListMerchantProductsQuery(Guid StoreId, string? Search, string? Status, string? Sort);

public sealed record GetMerchantProductQuery(Guid StoreId, Guid ProductId);

public sealed record MerchantProductListItemDto(
    Guid ProductId,
    string Name,
    string Slug,
    string Category,
    string? PrimaryImageUrl,
    string PrimarySku,
    long MinPricePiasters,
    int TotalAvailableStock,
    int VariantCount,
    bool IsPublished,
    bool IsFeatured);

public sealed record MerchantProductsOverviewDto(
    int TotalProducts,
    int PublishedCount,
    int TotalStockUnits,
    int OutOfStockCount,
    IReadOnlyList<MerchantProductListItemDto> Items);

public interface IMerchantCatalogQueryService
{
    Task<MerchantProductsOverviewDto> ListMerchantProductsAsync(ListMerchantProductsQuery query, CancellationToken ct = default);
    Task<ProductDetailDto?> GetMerchantProductAsync(Guid storeId, Guid productId, CancellationToken ct = default);
}

public sealed class ListMerchantProductsHandler(IMerchantCatalogQueryService queryService)
{
    public async Task<Result<MerchantProductsOverviewDto>> Handle(ListMerchantProductsQuery query, CancellationToken ct) =>
        await queryService.ListMerchantProductsAsync(query, ct);
}

public sealed class GetMerchantProductHandler(IMerchantCatalogQueryService queryService)
{
    public async Task<Result<ProductDetailDto>> Handle(GetMerchantProductQuery query, CancellationToken ct)
    {
        var dto = await queryService.GetMerchantProductAsync(query.StoreId, query.ProductId, ct);
        return dto is null
            ? Error.NotFound("product.not_found", "المنتج غير موجود.")
            : dto;
    }
}
