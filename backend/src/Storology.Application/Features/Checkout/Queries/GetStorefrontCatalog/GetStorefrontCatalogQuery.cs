using Storology.Application.Features.Catalog.Commands.CreateProduct;
using Storology.Common;

namespace Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;

public sealed record GetStorefrontCatalogQuery(string StoreSlug);

public sealed record GetStorefrontProductQuery(string StoreSlug, string ProductSlug);

public sealed record GetStorefrontOrderStatusQuery(string StoreSlug, Guid OrderId);

public sealed record StorefrontStoreDto(
    Guid StoreId,
    string Name,
    string Slug,
    string Category,
    string? Tagline,
    string? Description,
    string? LogoUrl,
    string? CoverUrl,
    string ContactPhone,
    string? WhatsApp,
    string Governorate,
    long FlatShippingFeePiasters,
    string Currency,
    string DeliveryEta,
    string? ReturnPolicy,
    string? PrivacyPolicy);

public sealed record StorefrontProductCardDto(
    Guid ProductId,
    string Name,
    string Slug,
    string Category,
    string? PrimaryImageUrl,
    long MinPricePiasters,
    int TotalAvailableStock,
    bool IsFeatured,
    Guid DefaultVariantId,
    string VariantSummary);

public sealed record StorefrontCatalogDto(
    StorefrontStoreDto Store,
    IReadOnlyList<StorefrontProductCardDto> Products);

public sealed record StorefrontProductPageDto(
    StorefrontStoreDto Store,
    ProductDetailDto Product);

public sealed record StorefrontOrderStatusDto(
    Guid OrderId,
    string OrderNumber,
    string OrderStatus,
    string PaymentStatus,
    bool NeedsRefund,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    string? TrackingNumber,
    string? ShipmentStatus,
    string? TrackingToken,
    IReadOnlyList<OrderTimelineItemDto> Timeline);

public sealed record OrderTimelineItemDto(string Title, string Detail, DateTimeOffset OccurredAtUtc);

public interface IStorefrontQueryService
{
    Task<StorefrontCatalogDto?> GetStorefrontCatalogAsync(string slug, CancellationToken ct = default);
    Task<StorefrontProductPageDto?> GetStorefrontProductAsync(string storeSlug, string productSlug, CancellationToken ct = default);
    Task<StorefrontOrderStatusDto?> GetOrderStatusAsync(string storeSlug, Guid orderId, CancellationToken ct = default);
}

public sealed class GetStorefrontCatalogHandler(IStorefrontQueryService queryService)
{
    public async Task<Result<StorefrontCatalogDto>> Handle(GetStorefrontCatalogQuery query, CancellationToken ct)
    {
        var dto = await queryService.GetStorefrontCatalogAsync(query.StoreSlug.Trim().ToLowerInvariant(), ct);
        return dto is null ? Error.NotFound("store.not_found", "المتجر غير موجود.") : dto;
    }
}

public sealed class GetStorefrontProductHandler(IStorefrontQueryService queryService)
{
    public async Task<Result<StorefrontProductPageDto>> Handle(GetStorefrontProductQuery query, CancellationToken ct)
    {
        var dto = await queryService.GetStorefrontProductAsync(
            query.StoreSlug.Trim().ToLowerInvariant(),
            query.ProductSlug.Trim().ToLowerInvariant(),
            ct);
        return dto is null ? Error.NotFound("product.not_found", "المنتج غير موجود.") : dto;
    }
}

public sealed class GetStorefrontOrderStatusHandler(IStorefrontQueryService queryService)
{
    public async Task<Result<StorefrontOrderStatusDto>> Handle(GetStorefrontOrderStatusQuery query, CancellationToken ct)
    {
        var dto = await queryService.GetOrderStatusAsync(query.StoreSlug.Trim().ToLowerInvariant(), query.OrderId, ct);
        return dto is null ? Error.NotFound("order.not_found", "الطلب غير موجود.") : dto;
    }
}
