using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Api.Common;
using Storology.Api.Contracts;
using Storology.Api.Extensions;
using Storology.Api.Security;
using Storology.Application.Features.Stores.Commands.UpsertStore;
using Storology.Application.Features.Stores.Dtos;
using Storology.Application.Features.Stores.Queries.GetMerchantStore;
using Storology.Domain.Common;
using Wolverine;

namespace Storology.Api.Controllers;

[Authorize(Policy = SecurityPolicies.RequireMerchant)]
[EnableRateLimiting(SecurityPolicies.MerchantApiRateLimit)]
[Route("api/merchant/store")]
public sealed class MerchantStoreController(IMessageBus bus, IHostEnvironment env) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetStore(CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<StoreDto?>>(new GetMerchantStoreQuery(User.GetRequiredMerchantId()), ct));

    [HttpPut]
    public async Task<IActionResult> UpsertStore([FromBody] UpsertStoreRequest req, CancellationToken ct)
    {
        var cmd = new UpsertStoreCommand(
            User.GetRequiredMerchantId(), req.Name, req.Slug, req.Category, req.Tagline, req.Description,
            req.LogoUrl, req.CoverUrl, req.OwnerName, req.ContactEmail, req.ContactPhone,
            req.WhatsApp, req.Governorate, req.PickupAddress, req.FlatShippingFeePiasters,
            req.DeliveryEta, req.ReturnPolicy, req.PrivacyPolicy, env.IsDevelopment());

        return ToActionResult(await bus.InvokeAsync<Result<StoreDto>>(cmd, ct));
    }

    [HttpGet("check-slug")]
    public async Task<IActionResult> CheckSlug([FromQuery] string slug, [FromQuery] string? storeName, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<CheckStoreSlugResult>>(
            new CheckStoreSlugQuery(User.GetRequiredMerchantId(), slug, storeName), ct));
}
