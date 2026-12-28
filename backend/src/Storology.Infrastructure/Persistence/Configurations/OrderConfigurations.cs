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

public sealed class CustomerConfiguration : IEntityTypeConfiguration<Customer>
{
    public void Configure(EntityTypeBuilder<Customer> builder)
    {
        builder.ToTable("customers");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.FullName).IsRequired().HasMaxLength(160);
        builder.Property(x => x.Phone).IsRequired().HasMaxLength(30);
        builder.HasIndex(x => new { x.StoreId, x.Phone });
        builder.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("orders", t =>
            t.HasCheckConstraint("ck_orders_amounts_non_negative", "\"SubtotalPiasters\" >= 0 AND \"ShippingFeePiasters\" >= 0 AND \"TotalPiasters\" >= 0"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.OrderNumber).IsRequired().HasMaxLength(40);
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
        builder.Property(x => x.PaymentStatus).HasConversion<string>().HasMaxLength(20);
        builder.Property(x => x.Currency).IsRequired().HasMaxLength(3);
        builder.Property(x => x.Version).IsRowVersion();
        builder.OwnsOne(x => x.ShippingAddress, sa =>
        {
            sa.Property(a => a.Governorate).HasColumnName("ship_governorate").HasMaxLength(80);
            sa.Property(a => a.Area).HasColumnName("ship_area").HasMaxLength(120);
            sa.Property(a => a.Street).HasColumnName("ship_street").HasMaxLength(250);
            sa.Property(a => a.Building).HasColumnName("ship_building").HasMaxLength(60);
            sa.Property(a => a.Floor).HasColumnName("ship_floor").HasMaxLength(40);
            sa.Property(a => a.Apartment).HasColumnName("ship_apartment").HasMaxLength(40);
            sa.Property(a => a.DeliveryNotes).HasColumnName("ship_notes").HasMaxLength(500);
        });
        builder.HasIndex(x => new { x.StoreId, x.OrderNumber }).IsUnique();
        builder.HasIndex(x => new { x.StoreId, x.Status, x.CreatedAtUtc });
        builder.HasOne<Store>().WithMany().HasForeignKey(x => x.StoreId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Customer>().WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
        builder.HasMany(x => x.Items).WithOne().HasForeignKey(i => i.OrderId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.Ignore(x => x.DomainEvents);
    }
}

public sealed class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> builder)
    {
        builder.ToTable("order_items", t =>
            t.HasCheckConstraint("ck_order_items_qty_positive", "\"Quantity\" > 0 AND \"UnitPricePiasters\" > 0"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ProductNameSnapshot).IsRequired().HasMaxLength(200);
        builder.Property(x => x.VariantLabelSnapshot).IsRequired().HasMaxLength(120);
        builder.Property(x => x.SkuSnapshot).IsRequired().HasMaxLength(80);
        builder.HasIndex(x => new { x.StoreId, x.OrderId });
    }
}
