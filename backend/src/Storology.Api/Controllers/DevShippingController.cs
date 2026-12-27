using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Storology.Api.Common;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Shipping.Commands.AdvanceShipment;
using Storology.Application.Features.Shipping.Dtos;
using Storology.Domain.Common;
using Wolverine;

namespace Storology.Api.Controllers;

[DevelopmentOnly]
[Authorize(Policy = SecurityPolicies.RequireStoreOwner)]
[Route("api/dev/shipping")]
public sealed class DevShippingController(IMessageBus bus, IStoreRepository stores) : ApiControllerBase
{
    [HttpGet("shipments")]
    public async Task<IActionResult> ListShipments(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<IReadOnlyList<StoreShipmentDto>>>(
            new ListStoreShipmentsQuery(storeId.Value), ct));
    }

    [HttpPost("{shipmentId:guid}/advance")]
    public async Task<IActionResult> Advance(Guid shipmentId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        var result = await bus.InvokeAsync<Result<string>>(new AdvanceShipmentCommand(storeId.Value, shipmentId), ct);
        return result.IsSuccess ? Ok(new { status = result.Value }) : ToProblemResult(result.Error);
    }
}
