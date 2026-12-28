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

public sealed class MerchantConfiguration : IEntityTypeConfiguration<Merchant>
{
    public void Configure(EntityTypeBuilder<Merchant> builder)
    {
        builder.ToTable("merchants");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Email).IsRequired().HasMaxLength(200);
        builder.Property(x => x.FullName).IsRequired().HasMaxLength(120);
        builder.Property(x => x.VerificationCodeHash).HasMaxLength(256);
        builder.HasIndex(x => x.Email).IsUnique();
        builder.Ignore(x => x.DomainEvents);
    }
}

public sealed class StoreConfiguration : IEntityTypeConfiguration<Store>
{
    public void Configure(EntityTypeBuilder<Store> builder)
    {
        builder.ToTable("stores", t =>
            t.HasCheckConstraint("ck_stores_shipping_non_negative", "\"FlatShippingFeePiasters\" >= 0"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Name).IsRequired().HasMaxLength(160);
        builder.Property(x => x.Slug).IsRequired().HasMaxLength(60);
        builder.Property(x => x.Currency).IsRequired().HasMaxLength(3);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => x.MerchantId).IsUnique();
        builder.HasIndex(x => x.Slug).IsUnique();
        builder.HasOne<Merchant>().WithOne().HasForeignKey<Store>(x => x.MerchantId).OnDelete(DeleteBehavior.Cascade);
        builder.Ignore(x => x.DomainEvents);
    }
}

public sealed class StorePaymentSettingsConfiguration : IEntityTypeConfiguration<StorePaymentSettings>
{
    public void Configure(EntityTypeBuilder<StorePaymentSettings> builder)
    {
        builder.ToTable("store_payment_settings");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.StoreId).IsUnique();
        builder.HasOne<Store>().WithOne().HasForeignKey<StorePaymentSettings>(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
    }
}
