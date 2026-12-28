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
using Microsoft.Extensions.Caching.Hybrid;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Mappings;
using Storology.Application.Features.Checkout.Dtos;
using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;

namespace Storology.Infrastructure.Persistence.Queries;

public sealed class StorefrontQueryService(
    StorologyDbContext db,
    HybridCache cache,
    ITrackingTokenService trackingTokenService) : IStorefrontQueryService
{
    public async Task<StorefrontCatalogDto?> GetStorefrontCatalogAsync(string slug, CancellationToken ct = default)
    {
        var storeId = await db.Stores.AsNoTracking()
            .Where(s => s.Slug == slug)
            .Select(s => (Guid?)s.Id)
            .FirstOrDefaultAsync(ct);

        if (!storeId.HasValue)
        {
            return null;
        }

        var cacheKey = $"storefront:catalog:{storeId.Value:N}";
        return await cache.GetOrCreateAsync(
            cacheKey,
            async token =>
            {
                var store = await db.Stores.AsNoTracking().FirstOrDefaultAsync(s => s.Id == storeId.Value, token);
                if (store is null)
                {
                    return null;
                }

                var products = await db.Products
                    .AsNoTracking()
                    .Include(p => p.Variants)
                    .Where(p => p.StoreId == storeId.Value && p.IsPublished && !p.IsDeleted)
                    .OrderByDescending(p => p.IsFeatured)
                    .ThenByDescending(p => p.CreatedAtUtc)
                    .ToListAsync(token);

                var cards = products
                    .Where(p => p.Variants.Count > 0)
                    .Select(p =>
                    {
                        var defaultVariant = p.Variants.FirstOrDefault(v => v.AvailableStock > 0) ?? p.Variants.First();
                        var sizes = p.Variants.Select(v => v.Size).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList();
                        var colors = p.Variants.Select(v => v.Color).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList();
                        var summaryParts = new List<string>();
                        if (sizes.Count > 0) summaryParts.Add(string.Join("–", sizes.First(), sizes.Last()));
                        if (colors.Count > 0) summaryParts.Add(string.Join("، ", colors));
                        var summary = summaryParts.Count > 0 ? string.Join(" · ", summaryParts) : defaultVariant.Sku;

                        return new StorefrontProductCardDto(
                            p.Id,
                            p.Name,
                            p.Slug,
                            p.Category,
                            p.PrimaryImageUrl,
                            p.Variants.Min(v => v.PricePiasters),
                            p.Variants.Sum(v => v.AvailableStock),
                            p.IsFeatured,
                            defaultVariant.Id,
                            summary);
                    })
                    .ToList();

                return new StorefrontCatalogDto(store.ToStorefrontStoreDto(), cards);
            },
            options: new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(2), LocalCacheExpiration = TimeSpan.FromSeconds(30) },
            tags: [$"store:{storeId.Value:N}"],
            cancellationToken: ct);
    }

    public async Task<StorefrontProductPageDto?> GetStorefrontProductAsync(string storeSlug, string productSlug, CancellationToken ct = default)
    {
        var store = await db.Stores.AsNoTracking().FirstOrDefaultAsync(s => s.Slug == storeSlug, ct);
        if (store is null)
        {
            return null;
        }

        var cacheKey = $"storefront:product:{store.Id:N}:{productSlug}";
        return await cache.GetOrCreateAsync(
            cacheKey,
            async token =>
            {
                var product = await db.Products
                    .AsNoTracking()
                    .Include(p => p.Variants)
                    .FirstOrDefaultAsync(p => p.StoreId == store.Id && p.Slug == productSlug && p.IsPublished && !p.IsDeleted, token);

                return product is null
                    ? null
                    : new StorefrontProductPageDto(store.ToStorefrontStoreDto(), product.ToProductDetailDto());
            },
            options: new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(2), LocalCacheExpiration = TimeSpan.FromSeconds(30) },
            tags: [$"store:{store.Id:N}"],
            cancellationToken: ct);
    }

    public async Task<StorefrontOrderStatusDto?> GetOrderStatusAsync(string storeSlug, Guid orderId, CancellationToken ct = default)
    {
        var storeId = await db.Stores.AsNoTracking()
            .Where(s => s.Slug == storeSlug)
            .Select(s => (Guid?)s.Id)
            .FirstOrDefaultAsync(ct);

        if (!storeId.HasValue)
        {
            return null;
        }

        var order = await db.Orders.AsNoTracking()
            .FirstOrDefaultAsync(o => o.StoreId == storeId.Value && o.Id == orderId, ct);

        if (order is null)
        {
            return null;
        }

        var shipment = await db.Shipments.AsNoTracking()
            .Include(s => s.Events)
            .FirstOrDefaultAsync(s => s.StoreId == storeId.Value && s.OrderId == orderId, ct);

        var timeline = new List<OrderTimelineItemDto>
        {
            new("تم إنشاء الطلب", $"رقم الطلب {order.OrderNumber}", order.CreatedAtUtc)
        };

        if (order.PaidAtUtc.HasValue)
        {
            timeline.Add(new("تم تأكيد الدفع", "تم التحقق من الدفع عبر الخادم", order.PaidAtUtc.Value));
        }

        if (shipment is not null)
        {
            foreach (var ev in shipment.Events.OrderBy(e => e.OccurredAtUtc))
            {
                timeline.Add(new(ev.TitleAr, ev.DescriptionAr, ev.OccurredAtUtc));
            }
        }

        var trackingToken = order.PaymentStatus == PaymentStatus.Paid
            ? trackingTokenService.IssueToken(storeId.Value, order.Id, TimeSpan.FromHours(24))
            : null;

        return new StorefrontOrderStatusDto(
            order.Id,
            order.OrderNumber,
            order.Status.ToString(),
            order.PaymentStatus.ToString(),
            order.NeedsRefund,
            order.SubtotalPiasters,
            order.ShippingFeePiasters,
            order.TotalPiasters,
            order.Currency,
            shipment?.TrackingNumber,
            shipment?.Status.ToString(),
            trackingToken,
            timeline.OrderBy(t => t.OccurredAtUtc).ToList());
    }
}
