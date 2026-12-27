using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Api.Common;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Application.Features.Orders.Commands.PrepareOrder;
using Storology.Application.Features.Orders.Dtos;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Application.Features.Wallet.Queries.GetMerchantWallet;
using Storology.Domain.Common;
using Wolverine;

namespace Storology.Api.Controllers;

[Authorize(Policy = SecurityPolicies.RequireStoreOwner)]
[EnableRateLimiting(SecurityPolicies.MerchantApiRateLimit)]
[Route("api/merchant")]
public sealed class MerchantOrdersController(IMessageBus bus, IStoreRepository stores) : ApiControllerBase
{
    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantDashboardDto>>(new GetMerchantDashboardQuery(storeId.Value), ct));
    }

    [HttpGet("orders")]
    public async Task<IActionResult> ListOrders(
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<PagedResult<MerchantOrderSummaryDto>>>(
            new ListMerchantOrdersQuery(storeId.Value, status, page, pageSize), ct));
    }

    [HttpGet("orders/{orderId:guid}")]
    public async Task<IActionResult> GetOrderDetail(Guid orderId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantOrderDetailDto>>(
            new GetMerchantOrderDetailQuery(storeId.Value, orderId), ct));
    }

    [HttpPost("orders/{orderId:guid}/prepare")]
    public async Task<IActionResult> PrepareOrder(Guid orderId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result>(new PrepareOrderCommand(storeId.Value, orderId), ct));
    }

    [HttpGet("wallet")]
    public async Task<IActionResult> GetWallet(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantWalletDto>>(
            new GetMerchantWalletQuery(storeId.Value, page, pageSize), ct));
    }
}
