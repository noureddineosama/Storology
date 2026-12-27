using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence;

public sealed class StorologyDbContext(DbContextOptions<StorologyDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Merchant> Merchants => Set<Merchant>();
    public DbSet<Store> Stores => Set<Store>();
    public DbSet<StorePaymentSettings> StorePaymentSettings => Set<StorePaymentSettings>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
    public DbSet<StockReservation> StockReservations => Set<StockReservation>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<PaymentAttempt> PaymentAttempts => Set<PaymentAttempt>();
    public DbSet<PaymentCallback> PaymentCallbacks => Set<PaymentCallback>();
    public DbSet<Shipment> Shipments => Set<Shipment>();
    public DbSet<ShipmentEvent> ShipmentEvents => Set<ShipmentEvent>();
    public DbSet<StoreWallet> StoreWallets => Set<StoreWallet>();
    public DbSet<WalletEntry> WalletEntries => Set<WalletEntry>();
    public DbSet<IdempotencyRecord> IdempotencyRecords => Set<IdempotencyRecord>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        ConfigureMerchant(builder);
        ConfigureStore(builder);
        ConfigureCatalog(builder);
        ConfigureOrders(builder);
        ConfigurePayments(builder);
        ConfigureShipping(builder);
        ConfigureWallet(builder);
        ConfigureIdempotency(builder);
    }

    private static void ConfigureMerchant(ModelBuilder builder)
    {
        builder.Entity<Merchant>(e =>
        {
            e.ToTable("merchants");
            e.HasKey(x => x.Id);
            e.Property(x => x.Email).IsRequired().HasMaxLength(200);
            e.Property(x => x.FullName).IsRequired().HasMaxLength(120);
            e.Property(x => x.VerificationCodeHash).HasMaxLength(256);
            e.HasIndex(x => x.Email).IsUnique();
            e.Ignore(x => x.DomainEvents);
        });
    }

    private static void ConfigureStore(ModelBuilder builder)
    {
        builder.Entity<Store>(e =>
        {
            e.ToTable("stores", t =>
                t.HasCheckConstraint("ck_stores_shipping_non_negative", "\"FlatShippingFeePiasters\" >= 0"));
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).IsRequired().HasMaxLength(160);
            e.Property(x => x.Slug).IsRequired().HasMaxLength(60);
            e.Property(x => x.Currency).IsRequired().HasMaxLength(3);
            e.Property(x => x.Version).IsRowVersion();
            e.HasIndex(x => x.MerchantId).IsUnique();
            e.HasIndex(x => x.Slug).IsUnique();
            e.HasOne<Merchant>().WithOne().HasForeignKey<Store>(x => x.MerchantId).OnDelete(DeleteBehavior.Cascade);
            e.Ignore(x => x.DomainEvents);
        });

        builder.Entity<StorePaymentSettings>(e =>
        {
            e.ToTable("store_payment_settings");
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.StoreId).IsUnique();
            e.HasOne<Store>().WithOne().HasForeignKey<StorePaymentSettings>(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
        });
    }

    private static void ConfigureCatalog(ModelBuilder builder)
    {
        var listComparer = new ValueComparer<List<string>>(
            (a, b) => a != null && b != null && a.SequenceEqual(b),
            c => c.Aggregate(0, (acc, v) => HashCode.Combine(acc, v.GetHashCode())),
            c => c.ToList());

        builder.Entity<Product>(e =>
        {
            e.ToTable("products");
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).IsRequired().HasMaxLength(200);
            e.Property(x => x.Slug).IsRequired().HasMaxLength(100);
            e.Property(x => x.GalleryUrls)
                .HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>())
                .Metadata.SetValueComparer(listComparer);
            e.Property(x => x.Version).IsRowVersion();
            e.HasIndex(x => new { x.StoreId, x.Slug }).IsUnique();
            e.HasIndex(x => new { x.StoreId, x.IsPublished, x.IsDeleted });
            e.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Variants).WithOne().HasForeignKey(v => v.ProductId).OnDelete(DeleteBehavior.Cascade);
            e.Navigation(x => x.Variants).UsePropertyAccessMode(PropertyAccessMode.Field);
            e.Ignore(x => x.DomainEvents);
        });

        builder.Entity<ProductVariant>(e =>
        {
            e.ToTable("product_variants", t =>
            {
                t.HasCheckConstraint("ck_variants_price_positive", "\"PricePiasters\" > 0");
                t.HasCheckConstraint("ck_variants_stock_non_negative", "\"StockOnHand\" >= 0 AND \"StockReserved\" >= 0 AND \"StockReserved\" <= \"StockOnHand\"");
            });
            e.HasKey(x => x.Id);
            e.Property(x => x.Sku).IsRequired().HasMaxLength(80);
            e.Property(x => x.Version).IsRowVersion();
            e.HasIndex(x => new { x.StoreId, x.Sku }).IsUnique();
            e.HasIndex(x => new { x.StoreId, x.ProductId });
        });

        builder.Entity<StockReservation>(e =>
        {
            e.ToTable("stock_reservations", t =>
                t.HasCheckConstraint("ck_reservations_qty_positive", "\"Quantity\" > 0"));
            e.HasKey(x => x.Id);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(x => new { x.StoreId, x.OrderId });
            e.HasIndex(x => new { x.Status, x.ExpiresAtUtc });
            e.HasOne<ProductVariant>().WithMany().HasForeignKey(x => x.VariantId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
        });
    }

    private static void ConfigureOrders(ModelBuilder builder)
    {
        builder.Entity<Customer>(e =>
        {
            e.ToTable("customers");
            e.HasKey(x => x.Id);
            e.Property(x => x.FullName).IsRequired().HasMaxLength(160);
            e.Property(x => x.Phone).IsRequired().HasMaxLength(30);
            e.HasIndex(x => new { x.StoreId, x.Phone });
            e.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<Order>(e =>
        {
            e.ToTable("orders", t =>
                t.HasCheckConstraint("ck_orders_amounts_non_negative", "\"SubtotalPiasters\" >= 0 AND \"ShippingFeePiasters\" >= 0 AND \"TotalPiasters\" >= 0"));
            e.HasKey(x => x.Id);
            e.Property(x => x.OrderNumber).IsRequired().HasMaxLength(40);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.PaymentStatus).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Currency).IsRequired().HasMaxLength(3);
            e.Property(x => x.Version).IsRowVersion();
            e.OwnsOne(x => x.ShippingAddress, sa =>
            {
                sa.Property(a => a.Governorate).HasColumnName("ship_governorate").HasMaxLength(80);
                sa.Property(a => a.Area).HasColumnName("ship_area").HasMaxLength(120);
                sa.Property(a => a.Street).HasColumnName("ship_street").HasMaxLength(250);
                sa.Property(a => a.Building).HasColumnName("ship_building").HasMaxLength(60);
                sa.Property(a => a.Floor).HasColumnName("ship_floor").HasMaxLength(40);
                sa.Property(a => a.Apartment).HasColumnName("ship_apartment").HasMaxLength(40);
                sa.Property(a => a.DeliveryNotes).HasColumnName("ship_notes").HasMaxLength(500);
            });
            e.HasIndex(x => new { x.StoreId, x.OrderNumber }).IsUnique();
            e.HasIndex(x => new { x.StoreId, x.Status, x.CreatedAtUtc });
            e.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Customer>().WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasMany(x => x.Items).WithOne().HasForeignKey(i => i.OrderId).OnDelete(DeleteBehavior.Cascade);
            e.Navigation(x => x.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
            e.Ignore(x => x.DomainEvents);
        });

        builder.Entity<OrderItem>(e =>
        {
            e.ToTable("order_items", t =>
                t.HasCheckConstraint("ck_order_items_qty_positive", "\"Quantity\" > 0 AND \"UnitPricePiasters\" > 0"));
            e.HasKey(x => x.Id);
            e.Property(x => x.ProductNameSnapshot).IsRequired().HasMaxLength(200);
            e.Property(x => x.VariantLabelSnapshot).IsRequired().HasMaxLength(120);
            e.Property(x => x.SkuSnapshot).IsRequired().HasMaxLength(80);
            e.HasIndex(x => new { x.StoreId, x.OrderId });
        });
    }

    private static void ConfigurePayments(ModelBuilder builder)
    {
        builder.Entity<PaymentAttempt>(e =>
        {
            e.ToTable("payment_attempts", t =>
                t.HasCheckConstraint("ck_payment_attempts_amount_positive", "\"AmountPiasters\" > 0"));
            e.HasKey(x => x.Id);
            e.Property(x => x.Provider).IsRequired().HasMaxLength(32);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Currency).IsRequired().HasMaxLength(3);
            e.Property(x => x.Version).IsRowVersion();
            // Intentionally NO unique index on (OrderId) WHERE Status='Succeeded' so late/double verified payments
            // never crash the callback; instead Order.NeedsRefund is flagged and surfaced on the dashboard (D-11).
            e.HasIndex(x => new { x.StoreId, x.OrderId });
            e.HasIndex(x => new { x.Status, x.CreatedAtUtc });
            e.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
            e.Ignore(x => x.DomainEvents);
        });

        builder.Entity<PaymentCallback>(e =>
        {
            e.ToTable("payment_callbacks");
            e.HasKey(x => x.Id);
            e.Property(x => x.Provider).IsRequired().HasMaxLength(32);
            e.Property(x => x.ExternalTransactionId).IsRequired().HasMaxLength(128);
            e.Property(x => x.PayloadSha256).IsRequired().HasMaxLength(64);
            // State-aware dedup key claimed ONLY AFTER valid signature verification (D-11)
            e.HasIndex(x => new { x.Provider, x.ExternalTransactionId, x.IsPending, x.IsSuccess }).IsUnique();
            e.HasIndex(x => new { x.StoreId, x.PaymentAttemptId });
        });
    }

    private static void ConfigureShipping(ModelBuilder builder)
    {
        builder.Entity<Shipment>(e =>
        {
            e.ToTable("shipments");
            e.HasKey(x => x.Id);
            e.Property(x => x.Carrier).IsRequired().HasMaxLength(80);
            e.Property(x => x.TrackingNumber).IsRequired().HasMaxLength(60);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.Version).IsRowVersion();
            // At most one shipment per order
            e.HasIndex(x => x.OrderId).IsUnique();
            e.HasIndex(x => x.TrackingNumber).IsUnique();
            e.HasIndex(x => new { x.StoreId, x.Status });
            e.HasOne<Order>().WithOne().HasForeignKey<Shipment>(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Events).WithOne().HasForeignKey(ev => ev.ShipmentId).OnDelete(DeleteBehavior.Cascade);
            e.Navigation(x => x.Events).UsePropertyAccessMode(PropertyAccessMode.Field);
            e.Ignore(x => x.DomainEvents);
        });

        builder.Entity<ShipmentEvent>(e =>
        {
            e.ToTable("shipment_events");
            e.HasKey(x => x.Id);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.TitleAr).IsRequired().HasMaxLength(120);
            e.Property(x => x.DescriptionAr).IsRequired().HasMaxLength(400);
            e.HasIndex(x => new { x.ShipmentId, x.OccurredAtUtc });
        });
    }

    private static void ConfigureWallet(ModelBuilder builder)
    {
        builder.Entity<StoreWallet>(e =>
        {
            e.ToTable("store_wallets");
            e.HasKey(x => x.StoreId);
            e.Ignore(x => x.Id);
            e.Property(x => x.Version).IsRowVersion();
            e.HasOne<Store>().WithOne().HasForeignKey<StoreWallet>(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
            e.Ignore(x => x.DomainEvents);
        });

        builder.Entity<WalletEntry>(e =>
        {
            e.ToTable("wallet_entries");
            e.HasKey(x => x.Id);
            e.Property(x => x.EntryType).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.DescriptionAr).IsRequired().HasMaxLength(250);
            e.HasIndex(x => new { x.StoreId, x.CreatedAtUtc });
            // Commission recorded at most once per order
            e.HasIndex(x => new { x.OrderId, x.EntryType })
                .IsUnique()
                .HasFilter("\"OrderId\" IS NOT NULL");
            e.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
        });
    }

    private static void ConfigureIdempotency(ModelBuilder builder)
    {
        builder.Entity<IdempotencyRecord>(e =>
        {
            e.ToTable("idempotency_records");
            e.HasKey(x => x.Id);
            e.Property(x => x.Scope).IsRequired().HasMaxLength(40);
            e.Property(x => x.Key).IsRequired().HasMaxLength(128);
            e.Property(x => x.RequestHash).IsRequired().HasMaxLength(64);
            e.HasIndex(x => new { x.StoreId, x.Scope, x.Key }).IsUnique();
            e.HasIndex(x => x.ExpiresAtUtc);
        });
    }
}
