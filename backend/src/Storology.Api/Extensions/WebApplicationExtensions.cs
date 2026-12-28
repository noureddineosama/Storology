using Microsoft.Extensions.FileProviders;
using Serilog;
using Storology.Api.Hubs;
using Storology.Api.Middleware;
using Storology.Api.Security;

namespace Storology.Api.Extensions;

public static class WebApplicationExtensions
{
    public static IHostBuilder UseValidatedDiContainer(this IHostBuilder hostBuilder)
    {
        hostBuilder.UseDefaultServiceProvider((_, options) =>
        {
            options.ValidateScopes = true;
            options.ValidateOnBuild = true;
        });

        return hostBuilder;
    }

    public static IHostBuilder UseStorologyLogging(this IHostBuilder hostBuilder)
    {
        hostBuilder.UseSerilog((context, configuration) =>
        {
            configuration
                .ReadFrom.Configuration(context.Configuration)
                .Enrich.FromLogContext()
                .WriteTo.Console();
        });

        return hostBuilder;
    }

    public static WebApplication UseStorologyPipeline(this WebApplication app)
    {
        app.UseExceptionHandler();
        app.UseMiddleware<SecurityHeadersMiddleware>();

        var uploadsPath = Path.Combine(app.Environment.ContentRootPath, "uploads");
        Directory.CreateDirectory(uploadsPath);
        app.UseStaticFiles(new StaticFileOptions
        {
            FileProvider = new PhysicalFileProvider(uploadsPath),
            RequestPath = "/uploads"
        });

        app.UseCors(SecurityPolicies.FrontendCors);
        app.UseAuthentication();
        app.UseMiddleware<TabSessionAuthenticationMiddleware>();
        app.UseAuthorization();
        app.UseRateLimiter();

        return app;
    }

    public static WebApplication MapStorologyEndpoints(this WebApplication app)
    {
        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
        }

        app.MapHealthChecks("/health");
        app.MapControllers();
        app.MapHub<MerchantHub>("/hubs/merchant");
        app.MapHub<TrackingHub>("/hubs/tracking");

        return app;
    }
}
