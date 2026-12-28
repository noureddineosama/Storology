using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Storology.Infrastructure.Services.Auth;

namespace Storology.Api.Middleware;

/// <summary>
/// Resolves per-tab encrypted merchant sessions sent via X-Storology-Tab-Token (or ?tab_token= for SignalR).
/// This allows multiple merchants to stay signed into separate browser tabs simultaneously without
/// shared-cookie collisions, while preserving standard cookie auth when the header is absent.
/// </summary>
public sealed class TabSessionAuthenticationMiddleware(
    RequestDelegate next,
    IDataProtectionProvider dataProtectionProvider)
{
    private readonly TicketDataFormat _ticketFormat =
        new(dataProtectionProvider.CreateProtector(IdentityAuthService.TabTokenProtectorPurpose));

    public async Task InvokeAsync(HttpContext context)
    {
        var token = context.Request.Headers[IdentityAuthService.TabTokenHeaderName].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(token) && context.Request.Path.StartsWithSegments("/hubs"))
        {
            token = context.Request.Query["tab_token"].FirstOrDefault();
        }

        if (!string.IsNullOrWhiteSpace(token))
        {
            try
            {
                var ticket = _ticketFormat.Unprotect(token);
                if (ticket is not null &&
                    (ticket.Properties.ExpiresUtc is null || ticket.Properties.ExpiresUtc > DateTimeOffset.UtcNow))
                {
                    context.User = ticket.Principal;
                }
                else
                {
                    // Expired or invalid tab token must never silently fall back to another tab's cookie.
                    context.User = new ClaimsPrincipal(new ClaimsIdentity());
                }
            }
            catch
            {
                context.User = new ClaimsPrincipal(new ClaimsIdentity());
            }
        }

        await next(context);
    }
}
