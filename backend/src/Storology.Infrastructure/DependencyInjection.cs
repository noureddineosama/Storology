using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Storology.Application.Features.Catalog.Queries.ListMerchantProducts;
using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;
using Storology.Application.Features.Identity.Queries.GetCurrentMerchant;
using Storology.Application.Features.Orders.Commands.PrepareOrder;
using Storology.Application.Features.Shipping.Commands.AdvanceShipment;
using Storology.Application.Features.Wallet.Queries.GetMerchantWallet;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Common;
using Storology.Infrastructure.BackgroundJobs;
using Storology.Infrastructure.Options;
using Storology.Infrastructure.Payments;
using Storology.Infrastructure.Persistence;
using Storology.Infrastructure.Persistence.Inbox;
using Storology.Infrastructure.Persistence.Outbox;
using Storology.Infrastructure.Persistence.Queries;
using Storology.Infrastructure.Persistence.Repositories;
using Storology.Infrastructure.Services.Auth;
using Storology.Infrastructure.Services.Caching;
using Storology.Infrastructure.Services.Clock;
using Storology.Infrastructure.Services.Email;
using Storology.Infrastructure.Services.Security;
using Storology.Infrastructure.Services.Shipping;
using Storology.Infrastructure.Services.Storage;
using Wolverine;
using Wolverine.EntityFrameworkCore;
using Wolverine.ErrorHandling;
using Wolverine.FluentValidation;
using Wolverine.Postgresql;

namespace Storology.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        // Strongly-typed validated options
        services.AddOptions<EmailOptions>()
            .Bind(configuration.GetSection(EmailOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<SecurityOptions>()
            .Bind(configuration.GetSection(SecurityOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<UrlOptions>()
            .Bind(configuration.GetSection(UrlOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<PaymobOptions>()
            .Bind(configuration.GetSection(PaymobOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddDbContextWithWolverineIntegration<StorologyDbContext>((sp, opts) =>
        {
            var conn = sp.GetRequiredService<IConfiguration>().GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");
            opts.UseNpgsql(conn);
        });

        services.AddIdentityCore<ApplicationUser>(opts =>
        {
            opts.Password.RequiredLength = 8;
            opts.Password.RequireDigit = false;
            opts.Password.RequireLowercase = false;
            opts.Password.RequireUppercase = false;
            opts.Password.RequireNonAlphanumeric = false;
            opts.User.RequireUniqueEmail = true;
            opts.Lockout.AllowedForNewUsers = true;
            opts.Lockout.MaxFailedAccessAttempts = 5;
            opts.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
        })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<StorologyDbContext>();

        // HybridCache + Redis (or in-memory fallback when Redis string omitted in isolated unit/test runs)
        var redisConnection = configuration.GetConnectionString("Redis");
        if (!string.IsNullOrWhiteSpace(redisConnection))
        {
            services.AddStackExchangeRedisCache(opts => opts.Configuration = redisConnection);
        }

        services.AddHybridCache();
        services.AddDataProtection();
        services.AddHttpContextAccessor();

        // Core services
        services.AddSingleton<IClock, SystemClock>();
        services.AddSingleton<ISecretProtector, DataProtectionSecretProtector>();
        services.AddSingleton<ITrackingTokenService, HmacTrackingTokenService>();
        services.AddScoped<IEmailSender, SmtpEmailSender>();
        services.AddScoped<IIdentityAuthService, IdentityAuthService>();
        services.AddScoped<IUnitOfWork, WolverineOutboxUnitOfWork>();

        // Repositories (1 per aggregate root)
        services.AddScoped<IMerchantRepository, MerchantRepository>();
        services.AddScoped<IStoreRepository, StoreRepository>();
        services.AddScoped<IStorePaymentSettingsRepository, StorePaymentSettingsRepository>();
        services.AddScoped<IProductRepository, ProductRepository>();
        services.AddScoped<IStockReservationRepository, StockReservationRepository>();
        services.AddScoped<ICustomerRepository, CustomerRepository>();
        services.AddScoped<IOrderRepository, OrderRepository>();
        services.AddScoped<IPaymentAttemptRepository, PaymentAttemptRepository>();
        services.AddScoped<IShipmentRepository, ShipmentRepository>();
        services.AddScoped<IStoreWalletRepository, StoreWalletRepository>();
        services.AddScoped<IIdempotencyRepository, IdempotencyRepository>();

        // Idempotent Inbox for external payment callbacks
        services.AddScoped<IPaymentCallbackRepository, PaymentCallbackInboxRepository>();

        // Query services
        services.AddScoped<IMerchantIdentityQueryService, MerchantIdentityQueryService>();
        services.AddScoped<IMerchantCatalogQueryService, MerchantCatalogQueryService>();
        services.AddScoped<IStorefrontQueryService, StorefrontQueryService>();
        services.AddScoped<IMerchantOrdersQueryService, MerchantOrdersQueryService>();
        services.AddScoped<ITrackingQueryService, TrackingQueryService>();
        services.AddScoped<IMerchantWalletQueryService, MerchantWalletQueryService>();

        // Gateways, Shipping, Cache, Storage, Seed, Background Jobs
        services.AddSingleton<FakePaymentGateway>();
        services.AddSingleton<IPaymentGateway>(sp => sp.GetRequiredService<FakePaymentGateway>());
        services.AddHttpClient<PaymobPaymentGateway>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(15);
        }).AddStandardResilienceHandler();
        services.AddTransient<IPaymentGateway>(sp => sp.GetRequiredService<PaymobPaymentGateway>());
        services.AddScoped<IPaymentGatewayResolver, PaymentGatewayResolver>();
        services.AddScoped<IShippingProvider, MockShippingProvider>();
        services.AddSingleton<ICatalogCacheInvalidator, HybridCatalogCacheInvalidator>();
        services.AddSingleton<IFileStorageService, LocalFileStorageService>();
        services.AddScoped<DemoDataSeeder>();

        services.AddHostedService<ReservationExpiryBackgroundService>();
        services.AddHostedService<PaymentReconciliationBackgroundService>();

        return services;
    }

    public static IHostBuilder UseStorologyMessaging(this IHostBuilder hostBuilder, IConfiguration configuration)
    {
        var defaultConnection = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");

        hostBuilder.UseWolverine(opts =>
        {
            opts.ServiceLocationPolicy = JasperFx.CodeGeneration.Model.ServiceLocationPolicy.AllowedButWarn;
            opts.Discovery.IncludeAssembly(typeof(Storology.Application.DependencyInjection).Assembly);
            opts.Discovery.IncludeAssembly(typeof(DependencyInjection).Assembly);

            opts.PersistMessagesWithPostgresql(defaultConnection, schemaName: "wolverine");
            opts.UseEntityFrameworkCoreTransactions();
            opts.UseFluentValidation();
            opts.OnException<DbUpdateConcurrencyException>().RetryTimes(5);
            opts.Policies.UseDurableLocalQueues();
            opts.Policies.UseDurableOutboxOnAllSendingEndpoints();
        });

        return hostBuilder;
    }

    public static async Task InitializeDatabaseInDevelopmentAsync(this IHost app)
    {
        var env = app.Services.GetRequiredService<IHostEnvironment>();
        if (!env.IsDevelopment())
        {
            return;
        }

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StorologyDbContext>();
        await db.Database.MigrateAsync();

        var seeder = scope.ServiceProvider.GetRequiredService<DemoDataSeeder>();
        await seeder.SeedAsync(useFakeGateway: true);
    }
}
