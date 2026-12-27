using Storology.Application.Features.Catalog.Dtos;

namespace Storology.Application.Features.Checkout.Dtos;

public sealed record CheckoutItemInput(Guid VariantId, int Quantity);

public sealed record PlaceCheckoutOrderResult(
    Guid OrderId,
    string OrderNumber,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    string OrderStatus,
    string PaymentStatus);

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
