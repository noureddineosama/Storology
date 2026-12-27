using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Serilog;
using Storology.Api;
using Storology.Api.Hubs;
using Storology.Api.Middleware;
using Storology.Api.Security;
using Storology.Application;
using Storology.Infrastructure;
using Storology.Infrastructure.Persistence;
using Wolverine;
using Wolverine.EntityFrameworkCore;
using Wolverine.FluentValidation;
using Wolverine.Postgresql;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseDefaultServiceProvider((_, options) =>
{
    options.ValidateScopes = true;
    options.ValidateOnBuild = true;
});

builder.Host.UseSerilog((context, configuration) =>
{
    configuration
        .ReadFrom.Configuration(context.Configuration)
        .Enrich.FromLogContext()
        .WriteTo.Console();
});

builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddApi(builder.Configuration, builder.Environment);

var defaultConnection = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");

builder.Host.UseWolverine(opts =>
{
    opts.Discovery.IncludeAssembly(typeof(Storology.Application.DependencyInjection).Assembly);
    opts.Discovery.IncludeAssembly(typeof(Storology.Infrastructure.DependencyInjection).Assembly);

    opts.PersistMessagesWithPostgresql(defaultConnection, schemaName: "wolverine");
    opts.UseEntityFrameworkCoreTransactions();
    opts.UseFluentValidation();
    opts.Policies.UseDurableLocalQueues();
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<StorologyDbContext>();
    await db.Database.MigrateAsync();

    var seeder = scope.ServiceProvider.GetRequiredService<DemoDataSeeder>();
    await seeder.SeedAsync(useFakeGateway: true);
}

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
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapHealthChecks("/health");
app.MapControllers();
app.MapHub<MerchantHub>("/hubs/merchant");
app.MapHub<TrackingHub>("/hubs/tracking");

await app.RunAsync();

public partial class Program;
