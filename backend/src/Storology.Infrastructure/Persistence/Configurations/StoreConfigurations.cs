using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Storology.Domain.Entities;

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
