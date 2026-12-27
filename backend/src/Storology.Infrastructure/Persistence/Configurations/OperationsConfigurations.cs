using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Storology.Infrastructure.Persistence.Configurations;

public sealed class PaymentAttemptConfiguration : IEntityTypeConfiguration<PaymentAttempt>
{
    public void Configure(EntityTypeBuilder<PaymentAttempt> builder)
    {
        builder.ToTable("payment_attempts", t =>
            t.HasCheckConstraint("ck_payment_attempts_amount_positive", "\"AmountPiasters\" > 0"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Provider).IsRequired().HasMaxLength(32);
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        builder.Property(x => x.Currency).IsRequired().HasMaxLength(3);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => new { x.StoreId, x.OrderId });
        builder.HasIndex(x => new { x.Status, x.CreatedAtUtc });
        builder.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
        builder.Ignore(x => x.DomainEvents);
    }
}

public sealed class PaymentCallbackConfiguration : IEntityTypeConfiguration<PaymentCallback>
{
    public void Configure(EntityTypeBuilder<PaymentCallback> builder)
    {
        builder.ToTable("payment_callbacks");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Provider).IsRequired().HasMaxLength(32);
        builder.Property(x => x.ExternalTransactionId).IsRequired().HasMaxLength(128);
        builder.Property(x => x.PayloadSha256).IsRequired().HasMaxLength(64);
        builder.HasIndex(x => new { x.Provider, x.ExternalTransactionId, x.IsPending, x.IsSuccess }).IsUnique();
        builder.HasIndex(x => new { x.StoreId, x.PaymentAttemptId });
    }
}

public sealed class ShipmentConfiguration : IEntityTypeConfiguration<Shipment>
{
    public void Configure(EntityTypeBuilder<Shipment> builder)
    {
        builder.ToTable("shipments");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Carrier).IsRequired().HasMaxLength(80);
        builder.Property(x => x.TrackingNumber).IsRequired().HasMaxLength(60);
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => x.OrderId).IsUnique();
        builder.HasIndex(x => x.TrackingNumber).IsUnique();
        builder.HasIndex(x => new { x.StoreId, x.Status });
        builder.HasOne<Order>().WithOne().HasForeignKey<Shipment>(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Events).WithOne().HasForeignKey(ev => ev.ShipmentId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Events).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.Ignore(x => x.DomainEvents);
    }
}

public sealed class ShipmentEventConfiguration : IEntityTypeConfiguration<ShipmentEvent>
{
    public void Configure(EntityTypeBuilder<ShipmentEvent> builder)
    {
        builder.ToTable("shipment_events");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
        builder.Property(x => x.TitleAr).IsRequired().HasMaxLength(120);
        builder.Property(x => x.DescriptionAr).IsRequired().HasMaxLength(400);
        builder.HasIndex(x => new { x.ShipmentId, x.OccurredAtUtc });
    }
}

public sealed class StoreWalletConfiguration : IEntityTypeConfiguration<StoreWallet>
{
    public void Configure(EntityTypeBuilder<StoreWallet> builder)
    {
        builder.ToTable("store_wallets");
        builder.HasKey(x => x.StoreId);
        builder.Ignore(x => x.Id);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasOne<Store>().WithOne().HasForeignKey<StoreWallet>(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
        builder.Ignore(x => x.DomainEvents);
    }
}

public sealed class WalletEntryConfiguration : IEntityTypeConfiguration<WalletEntry>
{
    public void Configure(EntityTypeBuilder<WalletEntry> builder)
    {
        builder.ToTable("wallet_entries");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.EntryType).HasConversion<string>().HasMaxLength(24);
        builder.Property(x => x.DescriptionAr).IsRequired().HasMaxLength(250);
        builder.HasIndex(x => new { x.StoreId, x.CreatedAtUtc });
        builder.HasIndex(x => new { x.OrderId, x.EntryType })
            .IsUnique()
            .HasFilter("\"OrderId\" IS NOT NULL");
        builder.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class IdempotencyRecordConfiguration : IEntityTypeConfiguration<IdempotencyRecord>
{
    public void Configure(EntityTypeBuilder<IdempotencyRecord> builder)
    {
        builder.ToTable("idempotency_records");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Scope).IsRequired().HasMaxLength(40);
        builder.Property(x => x.Key).IsRequired().HasMaxLength(128);
        builder.Property(x => x.RequestHash).IsRequired().HasMaxLength(64);
        builder.HasIndex(x => new { x.StoreId, x.Scope, x.Key }).IsUnique();
        builder.HasIndex(x => x.ExpiresAtUtc);
    }
}
