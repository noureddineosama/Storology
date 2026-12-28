using Microsoft.AspNetCore.Identity;
using OpenTelemetry.Trace;
using Storology.Api.Common;
using Storology.Api.Hubs;
using Storology.Api.Middleware;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Infrastructure.Options;

namespace Storology.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddApi(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        services.AddControllers(opts =>
        {
            opts.Conventions.Add(new DevelopmentOnlyControllerConvention(environment.IsDevelopment()));
        });
        services.AddProblemDetails();
        services.AddExceptionHandler<GlobalExceptionHandler>();
        services.AddOpenApi();
        services.AddSignalR();
        services.AddSingleton<IRealtimeNotifier, SignalRRealtimeNotifier>();
        services.AddHealthChecks();

        services.AddAuthentication(IdentityConstants.ApplicationScheme)
            .AddCookie(IdentityConstants.ApplicationScheme, opts =>
            {
                opts.Cookie.Name = "storology.auth";
                opts.Cookie.HttpOnly = true;
                opts.Cookie.SameSite = environment.IsDevelopment() ? SameSiteMode.Lax : SameSiteMode.None;
                opts.Cookie.SecurePolicy = environment.IsDevelopment()
                    ? CookieSecurePolicy.SameAsRequest
                    : CookieSecurePolicy.Always;
                opts.SlidingExpiration = true;
                opts.ExpireTimeSpan = TimeSpan.FromDays(7);
                opts.Events.OnRedirectToLogin = ctx =>
                {
                    ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };
                opts.Events.OnRedirectToAccessDenied = ctx =>
                {
                    ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                };
            });

        services.AddStorologyAuthorization();
        services.AddAntiforgery(opts =>
        {
            opts.HeaderName = "X-CSRF-TOKEN";
            opts.Cookie.Name = "storology.csrf";
            opts.Cookie.HttpOnly = true;
            opts.Cookie.SameSite = environment.IsDevelopment() ? SameSiteMode.Lax : SameSiteMode.None;
            opts.Cookie.SecurePolicy = environment.IsDevelopment()
                ? CookieSecurePolicy.SameAsRequest
                : CookieSecurePolicy.Always;
        });

        var urls = configuration.GetSection(UrlOptions.SectionName).Get<UrlOptions>() ?? new UrlOptions();
        var allowedOrigins = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            urls.StorefrontBaseUrl.TrimEnd('/'),
            urls.DashboardBaseUrl.TrimEnd('/'),
            urls.StorefrontBaseUrl.TrimEnd('/').Replace("127.0.0.1", "localhost", StringComparison.OrdinalIgnoreCase),
            urls.DashboardBaseUrl.TrimEnd('/').Replace("127.0.0.1", "localhost", StringComparison.OrdinalIgnoreCase)
        };
        var extraOrigins = configuration["Urls:ExtraAllowedOrigins"];
        if (!string.IsNullOrWhiteSpace(extraOrigins))
        {
            foreach (var origin in extraOrigins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                allowedOrigins.Add(origin.TrimEnd('/'));
            }
        }
        services.AddCors(opts =>
        {
            opts.AddPolicy(SecurityPolicies.FrontendCors, policy =>
            {
                policy.WithOrigins([.. allowedOrigins])
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials()
                    .WithExposedHeaders("X-Storology-Tab-Token");
            });
        });

        services.AddStorologyRateLimiting(configuration, environment.IsDevelopment());

        services.AddOpenTelemetry()
            .WithTracing(tracing => tracing
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation());

        return services;
    }
}
