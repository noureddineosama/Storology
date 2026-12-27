using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Application.Features.Orders.Commands.PrepareOrder;

public sealed record PrepareOrderCommand(Guid StoreId, Guid OrderId);

public sealed record GetMerchantDashboardQuery(Guid StoreId);

public sealed record ListMerchantOrdersQuery(Guid StoreId, string? Status);

public sealed record GetMerchantOrderDetailQuery(Guid StoreId, Guid OrderId);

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
            return Result.Failure(Error.NotFound("order.not_found", "ط§ظ„ط·ظ„ط¨ ط؛ظٹط± ظ…ظˆط¬ظˆط¯."));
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
        return dto is null ? Error.NotFound("order.not_found", "ط§ظ„ط·ظ„ط¨ ط؛ظٹط± ظ…ظˆط¬ظˆط¯.") : dto;
    }
}
