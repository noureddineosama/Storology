using Storology.Application.Features.Catalog.Dtos;
using Storology.Domain.Common;

namespace Storology.Application.Features.Catalog.Queries.ListMerchantProducts;

public sealed record ListMerchantProductsQuery(
    Guid StoreId,
    string? Search,
    string? Status,
    string? Sort,
    int Page = 1,
    int PageSize = 20);

public sealed record GetMerchantProductQuery(Guid StoreId, Guid ProductId);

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
