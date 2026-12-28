using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Storology.Api.Common;
using Storology.Api.Contracts;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Payments.Commands.UpdatePaymentSettings;
using Storology.Application.Features.Payments.Dtos;
using Storology.Domain.Common;
using Storology.Infrastructure.Options;
using Wolverine;

namespace Storology.Api.Controllers;

[Authorize(Policy = SecurityPolicies.RequireStoreOwner)]
[EnableRateLimiting(SecurityPolicies.MerchantApiRateLimit)]
[Route("api/merchant/payments")]
public sealed class MerchantPaymentsController(
    IMessageBus bus,
    IStoreRepository stores,
    IOptions<UrlOptions> urls,
    IHostEnvironment env) : ApiControllerBase
{
    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<PaymentSettingsDto>>(
            new GetPaymentSettingsQuery(storeId.Value, urls.Value.PublicApiBaseUrl, env.IsDevelopment()), ct));
    }

    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdatePaymentSettingsRequest req, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        var cmd = new UpdatePaymentSettingsCommand(
            storeId.Value, req.PaymobCardEnabled, req.PublicKey, req.SecretKey,
            req.HmacSecret, req.CardIntegrationId, req.UseFakeGateway, env.IsDevelopment(),
            urls.Value.PublicApiBaseUrl);
        return ToActionResult(await bus.InvokeAsync<Result<PaymentSettingsDto>>(cmd, ct));
    }
}
