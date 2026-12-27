using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Domain.Common;
using Storology.Infrastructure.Services.Auth;

namespace Storology.Api.Security;

public static class SecurityPolicies
{
    public const string AuthRateLimit = "auth";
    public const string CheckoutRateLimit = "checkout";
    public const string TrackingRateLimit = "tracking";
    public const string WebhookRateLimit = "webhook";
    public const string FrontendCors = "frontend";

    public const string RequireMerchant = "RequireMerchant";
    public const string RequireStoreOwner = "RequireStoreOwner";
    public const string RequireAdmin = "RequireAdmin";

    public static IServiceCollection AddStorologyAuthorization(this IServiceCollection services)
    {
        services.AddScoped<IAuthorizationHandler, StoreOwnerAuthorizationHandler>();

        services.AddAuthorizationBuilder()
            .AddPolicy(RequireMerchant, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Merchant, AppRoles.Admin)
                .RequireClaim(IdentityAuthService.EmailVerifiedClaimType, "true"))
            .AddPolicy(RequireStoreOwner, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Merchant, AppRoles.Admin)
                .RequireClaim(IdentityAuthService.EmailVerifiedClaimType, "true")
                .AddRequirements(new StoreOwnerRequirement()))
            .AddPolicy(RequireAdmin, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Admin));

        return services;
    }

    public static IServiceCollection AddStorologyRateLimiting(this IServiceCollection services, bool isDevelopment = false)
    {
        services.AddRateLimiter(opts =>
        {
            opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            opts.AddFixedWindowLimiter(AuthRateLimit, o =>
            {
                o.PermitLimit = isDevelopment ? 200 : 20;
                o.Window = TimeSpan.FromMinutes(1);
                o.QueueLimit = 0;
            });

            opts.AddFixedWindowLimiter(CheckoutRateLimit, o =>
            {
                o.PermitLimit = 30;
                o.Window = TimeSpan.FromMinutes(1);
                o.QueueLimit = 0;
            });

            opts.AddFixedWindowLimiter(TrackingRateLimit, o =>
            {
                o.PermitLimit = 30;
                o.Window = TimeSpan.FromMinutes(1);
                o.QueueLimit = 0;
            });

            opts.AddFixedWindowLimiter(WebhookRateLimit, o =>
            {
                o.PermitLimit = 120;
                o.Window = TimeSpan.FromMinutes(1);
                o.QueueLimit = 0;
            });
        });

        return services;
    }
}
