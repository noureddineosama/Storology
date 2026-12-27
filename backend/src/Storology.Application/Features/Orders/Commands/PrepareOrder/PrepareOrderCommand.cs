using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;
using Storology.Application.Ports;
using Storology.Common;

namespace Storology.Application.Features.Orders.Commands.PrepareOrder;

public sealed record PrepareOrderCommand(Guid StoreId, Guid OrderId);

public sealed record GetMerchantDashboardQuery(Guid StoreId);

public sealed record ListMerchantOrdersQuery(Guid StoreId, string? Status);

public sealed record GetMerchantOrderDetailQuery(Guid StoreId, Guid OrderId);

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

public interface IMerchantOrdersQueryService
{
    Task<MerchantDashboardDto> GetDashboardAsync(Guid storeId, CancellationToken ct = default);
    Task<IReadOnlyList<MerchantOrderSummaryDto>> ListOrdersAsync(Guid storeId, string? status, CancellationToken ct = default);
    Task<MerchantOrderDetailDto?> GetOrderDetailAsync(Guid storeId, Guid orderId, CancellationToken ct = default);
}

public sealed class PrepareOrderHandler(
    IOrderRepository orders,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result> Handle(PrepareOrderCommand cmd, CancellationToken ct)
    {
        var order = await orders.GetByIdWithItemsAsync(cmd.StoreId, cmd.OrderId, ct);
        if (order is null)
        {
            return Result.Failure(Error.NotFound("order.not_found", "الطلب غير موجود."));
        }

        var result = order.StartProcessing(clock.UtcNow);
        if (result.IsFailure)
        {
            return result;
        }

        await uow.CommitAsync(ct);
        return Result.Success();
    }
}

public sealed class GetMerchantDashboardHandler(IMerchantOrdersQueryService queryService)
{
    public async Task<Result<MerchantDashboardDto>> Handle(GetMerchantDashboardQuery query, CancellationToken ct) =>
        await queryService.GetDashboardAsync(query.StoreId, ct);
}

public sealed class ListMerchantOrdersHandler(IMerchantOrdersQueryService queryService)
{
    public async Task<Result<IReadOnlyList<MerchantOrderSummaryDto>>> Handle(ListMerchantOrdersQuery query, CancellationToken ct) =>
        Result.Success(await queryService.ListOrdersAsync(query.StoreId, query.Status, ct));
}

public sealed class GetMerchantOrderDetailHandler(IMerchantOrdersQueryService queryService)
{
    public async Task<Result<MerchantOrderDetailDto>> Handle(GetMerchantOrderDetailQuery query, CancellationToken ct)
    {
        var dto = await queryService.GetOrderDetailAsync(query.StoreId, query.OrderId, ct);
        return dto is null ? Error.NotFound("order.not_found", "الطلب غير موجود.") : dto;
    }
}
