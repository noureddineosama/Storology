namespace Storology.Application.Features.Shipping.Commands.AdvanceShipment;

public sealed record ShipmentEventDto(
    string Status,
    string TitleAr,
    string DescriptionAr,
    DateTimeOffset OccurredAtUtc);

public sealed record StoreShipmentDto(
    Guid ShipmentId,
    Guid OrderId,
    string OrderNumber,
    string CustomerName,
    string Governorate,
    string Carrier,
    string TrackingNumber,
    string Status,
    string OrderStatus,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset EtaFromUtc,
    DateTimeOffset EtaToUtc,
    IReadOnlyList<ShipmentEventDto> Events);

public sealed record TrackingLookupResult(
    string TrackingToken,
    string OrderNumber,
    string TrackingNumber);

public sealed record PublicTrackingItemDto(
    string ProductName,
    string VariantLabel,
    int Quantity,
    long LineTotalPiasters);

public sealed record PublicTrackingDto(
    string StoreName,
    string StoreSlug,
    string StoreContactPhone,
    Guid OrderId,
    string OrderNumber,
    string OrderStatus,
    string TrackingNumber,
    string Carrier,
    string ShipmentStatus,
    int TotalWeightGrams,
    string RecipientName,
    string Governorate,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    DateTimeOffset EtaFromUtc,
    DateTimeOffset EtaToUtc,
    IReadOnlyList<ShipmentEventDto> Events,
    IReadOnlyList<PublicTrackingItemDto> Items);
