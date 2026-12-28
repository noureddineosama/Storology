using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.FileProviders;
using Serilog;
using Storology.Api.Hubs;
using Storology.Api.Middleware;
using Storology.Api.Security;
using Storology.Infrastructure.Services.Storage;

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
        var forwardedOptions = new ForwardedHeadersOptions
        {
            ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
        };
        forwardedOptions.KnownIPNetworks.Clear();
        forwardedOptions.KnownProxies.Clear();
        app.UseForwardedHeaders(forwardedOptions);

        app.UseExceptionHandler();
        app.UseMiddleware<SecurityHeadersMiddleware>();

        var uploadsPath = LocalFileStorageService.ResolveUploadsRoot(app.Environment);
        Directory.CreateDirectory(uploadsPath);
        EnsureSeedUploadsCopied(app.Environment.ContentRootPath, uploadsPath);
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

    private static void EnsureSeedUploadsCopied(string contentRootPath, string targetUploadsPath)
    {
        var bundledSeedDir = Path.Combine(contentRootPath, "uploads", "seed");
        var targetSeedDir = Path.Combine(targetUploadsPath, "seed");
        if (!Directory.Exists(bundledSeedDir) ||
            string.Equals(Path.GetFullPath(bundledSeedDir), Path.GetFullPath(targetSeedDir), StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        Directory.CreateDirectory(targetSeedDir);
        foreach (var srcFile in Directory.GetFiles(bundledSeedDir))
        {
            var destFile = Path.Combine(targetSeedDir, Path.GetFileName(srcFile));
            if (!File.Exists(destFile))
            {
                File.Copy(srcFile, destFile);
            }
        }
    }
}
