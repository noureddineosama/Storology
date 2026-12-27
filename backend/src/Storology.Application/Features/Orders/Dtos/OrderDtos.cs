using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;

namespace Storology.Application.Features.Orders.Commands.PrepareOrder;

public sealed record MerchantOrderSummaryDto(
    Guid OrderId,
    string OrderNumber,
    string CustomerName,
    string CustomerPhone,
    string Governorate,
    string OrderStatus,
    string PaymentStatus,
    bool NeedsRefund,
    string? NeedsRefundReason,
    string? ShipmentStatus,
    string? TrackingNumber,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    int ItemsCount,
    DateTimeOffset CreatedAtUtc);

public sealed record MerchantDashboardDto(
    long TotalPaidSalesPiasters,
    int TotalOrdersCount,
    int CompletedOrdersCount,
    int NeedsRefundCount,
    long TotalCommissionPiasters,
    long WalletBalancePiasters,
    string Currency,
    IReadOnlyList<MerchantOrderSummaryDto> RecentOrders);

public sealed record MerchantOrderItemDto(
    Guid OrderItemId,
    Guid ProductId,
    Guid VariantId,
    string ProductName,
    string VariantLabel,
    string Sku,
    long UnitPricePiasters,
    int Quantity,
    long LineTotalPiasters,
    int CurrentStockOnHand);

public sealed record MerchantOrderDetailDto(
    Guid OrderId,
    string OrderNumber,
    string OrderStatus,
    string PaymentStatus,
    bool NeedsRefund,
    string? NeedsRefundReason,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    string CustomerName,
    string CustomerPhone,
    string? CustomerAltPhone,
    string? CustomerEmail,
    string Governorate,
    string Area,
    string Street,
    string? Building,
    string? Floor,
    string? Apartment,
    string? DeliveryNotes,
    string? PaymentProvider,
    string? ExternalTransactionId,
    bool HmacVerified,
    Guid? ShipmentId,
    string? TrackingNumber,
    string? Carrier,
    string? ShipmentStatus,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? PaidAtUtc,
    DateTimeOffset? CompletedAtUtc,
    IReadOnlyList<MerchantOrderItemDto> Items,
    IReadOnlyList<OrderTimelineItemDto> Timeline);
