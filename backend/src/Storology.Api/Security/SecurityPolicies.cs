using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    public const string MerchantApiRateLimit = "merchant-api";
    public const string UploadRateLimit = "upload";
    public const string FrontendCors = "frontend";

    public const string RequireMerchant = "RequireMerchant";
    public const string RequireStoreOwner = "RequireStoreOwner";
    public const string RequireAdmin = "RequireAdmin";
    public const string RequireOwner = "RequireOwner";

    public static IServiceCollection AddStorologyAuthorization(this IServiceCollection services)
    {
        services.AddScoped<IAuthorizationHandler, StoreOwnerAuthorizationHandler>();

        services.AddAuthorizationBuilder()
            .AddPolicy(RequireMerchant, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Merchant, AppRoles.Admin, AppRoles.Owner)
                .RequireClaim(IdentityAuthService.EmailVerifiedClaimType, "true"))
            .AddPolicy(RequireStoreOwner, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Merchant, AppRoles.Admin, AppRoles.Owner)
                .RequireClaim(IdentityAuthService.EmailVerifiedClaimType, "true")
                .AddRequirements(new StoreOwnerRequirement()))
            .AddPolicy(RequireAdmin, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Admin, AppRoles.Owner))
            .AddPolicy(RequireOwner, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(AppRoles.Owner));

        return services;
    }

    public static IServiceCollection AddStorologyRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration,
        bool isDevelopment = false)
    {
        var rl = configuration.GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>()
            ?? new RateLimitingOptions();
        var window = TimeSpan.FromSeconds(Math.Max(1, rl.WindowSeconds));
        var authLimit = isDevelopment && rl.AuthPermitLimit == 20 ? 200 : rl.AuthPermitLimit;

        services.AddRateLimiter(opts =>
        {
            opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            opts.OnRejected = async (context, ct) =>
            {
                var retryAfterSeconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
                    ? Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds))
                    : (int)window.TotalSeconds;

                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                context.HttpContext.Response.Headers.RetryAfter = retryAfterSeconds.ToString();
                context.HttpContext.Response.ContentType = "application/problem+json";

                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status429TooManyRequests,
                    Title = "rate_limit.exceeded",
                    Detail = "تم تجاوز الحد المسموح من الطلبات. يرجى المحاولة بعد قليل.",
                    Type = "https://storology.local/errors/rate_limit.exceeded"
                };
                problem.Extensions["errorCode"] = "rate_limit.exceeded";
                problem.Extensions["retryAfterSeconds"] = retryAfterSeconds;

                await context.HttpContext.Response.WriteAsJsonAsync(problem, ct);
            };

            // Global partitioned limiter per authenticated user or client IP (skips /health)
            opts.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
            {
                if (httpContext.Request.Path.StartsWithSegments("/health"))
                {
                    return RateLimitPartition.GetNoLimiter("health");
                }

                var key = ResolveUserOrIpPartitionKey(httpContext);
                return RateLimitPartition.GetSlidingWindowLimiter(
                    $"global:{key}",
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = rl.GlobalPermitLimit,
                        Window = window,
                        SegmentsPerWindow = 6,
                        QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                        QueueLimit = 0
                    });
            });

            // Auth endpoints: strict per-IP fixed window (brute-force protection)
            opts.AddPolicy(AuthRateLimit, httpContext =>
                RateLimitPartition.GetFixedWindowLimiter(
                    $"auth:{ResolveClientIp(httpContext)}",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = authLimit,
                        Window = window,
                        QueueLimit = 0
                    }));

            // Checkout & payment initiation: per-IP sliding window (prevents stock reservation abuse)
            opts.AddPolicy(CheckoutRateLimit, httpContext =>
                RateLimitPartition.GetSlidingWindowLimiter(
                    $"checkout:{ResolveClientIp(httpContext)}",
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = rl.CheckoutPermitLimit,
                        Window = window,
                        SegmentsPerWindow = 6,
                        QueueLimit = 0
                    }));

            // Public tracking lookup: per-IP fixed window (prevents phone/order enumeration)
            opts.AddPolicy(TrackingRateLimit, httpContext =>
                RateLimitPartition.GetFixedWindowLimiter(
                    $"tracking:{ResolveClientIp(httpContext)}",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = rl.TrackingPermitLimit,
                        Window = window,
                        QueueLimit = 0
                    }));

            // Payment webhooks: per-IP token bucket (allows gateway retry bursts without dropping)
            opts.AddPolicy(WebhookRateLimit, httpContext =>
                RateLimitPartition.GetTokenBucketLimiter(
                    $"webhook:{ResolveClientIp(httpContext)}",
                    _ => new TokenBucketRateLimiterOptions
                    {
                        TokenLimit = rl.WebhookTokenLimit,
                        TokensPerPeriod = rl.WebhookTokensPerMinute,
                        ReplenishmentPeriod = window,
                        AutoReplenishment = true,
                        QueueLimit = 0
                    }));

            // Authenticated merchant APIs: per-merchant sliding window
            opts.AddPolicy(MerchantApiRateLimit, httpContext =>
                RateLimitPartition.GetSlidingWindowLimiter(
                    $"merchant:{ResolveUserOrIpPartitionKey(httpContext)}",
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = rl.MerchantApiPermitLimit,
                        Window = window,
                        SegmentsPerWindow = 6,
                        QueueLimit = 0
                    }));

            // Image uploads: per-merchant fixed window (protects disk & bandwidth)
            opts.AddPolicy(UploadRateLimit, httpContext =>
                RateLimitPartition.GetFixedWindowLimiter(
                    $"upload:{ResolveUserOrIpPartitionKey(httpContext)}",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = rl.UploadPermitLimit,
                        Window = window,
                        QueueLimit = 0
                    }));
        });

        return services;
    }

    private static string ResolveUserOrIpPartitionKey(HttpContext context)
    {
        var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        return !string.IsNullOrWhiteSpace(userId)
            ? $"user:{userId}"
            : $"ip:{ResolveClientIp(context)}";
    }

    private static string ResolveClientIp(HttpContext context)
    {
        var forwarded = context.Request.Headers["X-Forwarded-For"].FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(forwarded))
        {
            var firstIp = forwarded.Split(',')[0].Trim();
            if (!string.IsNullOrWhiteSpace(firstIp))
            {
                return firstIp;
            }
        }

        return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}
