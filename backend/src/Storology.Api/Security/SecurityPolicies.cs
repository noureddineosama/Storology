using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace Storology.Api.Security;

public static class SecurityPolicies
{
    public const string AuthRateLimit = "auth";
    public const string CheckoutRateLimit = "checkout";
    public const string TrackingRateLimit = "tracking";
    public const string WebhookRateLimit = "webhook";
    public const string FrontendCors = "frontend";

    public static IServiceCollection AddStorologyRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(opts =>
        {
            opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            opts.AddFixedWindowLimiter(AuthRateLimit, o =>
            {
                o.PermitLimit = 20;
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
