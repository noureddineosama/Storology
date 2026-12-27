using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Storology.Application.Common.Interfaces;
using Storology.Infrastructure.Services.Auth;

namespace Storology.Api.Security;

public sealed class StoreOwnerAuthorizationHandler(IStoreRepository stores)
    : AuthorizationHandler<StoreOwnerRequirement>
{
    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        StoreOwnerRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true)
        {
            return;
        }

        // Fast path: store_id claim is already present in the signed auth cookie
        var storeClaim = context.User.FindFirstValue(IdentityAuthService.StoreIdClaimType);
        if (Guid.TryParse(storeClaim, out _))
        {
            context.Succeed(requirement);
            return;
        }

        // Fallback: check repository in case store was just created before cookie refresh
        var idValue = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(idValue, out var merchantId))
        {
            return;
        }

        var store = await stores.GetByMerchantIdAsync(merchantId);
        if (store is not null)
        {
            context.Succeed(requirement);
        }
    }
}
