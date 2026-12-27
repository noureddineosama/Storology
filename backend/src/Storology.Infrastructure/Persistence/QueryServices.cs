using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;
using Storology.Application.Features.Catalog.Commands.CreateProduct;
using Storology.Application.Features.Catalog.Dtos;
using Storology.Application.Features.Catalog.Queries.ListMerchantProducts;
using Storology.Application.Features.Checkout.Dtos;
using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;
using Storology.Application.Features.Identity.Dtos;
using Storology.Application.Features.Identity.Queries.GetCurrentMerchant;
using Storology.Application.Features.Orders.Commands.PrepareOrder;
using Storology.Application.Features.Orders.Dtos;
using Storology.Application.Features.Shipping.Commands.AdvanceShipment;
using Storology.Application.Features.Shipping.Dtos;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Application.Features.Wallet.Queries.GetMerchantWallet;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Entities;
using Storology.Domain.Enums;

namespace Storology.Infrastructure.Persistence;

public sealed class MerchantIdentityQueryService(StorologyDbContext db) : IMerchantIdentityQueryService
{
    public async Task<CurrentMerchantDto?> GetCurrentMerchantAsync(Guid merchantId, CancellationToken ct = default)
    {
        var merchant = await db.Merchants
            .AsNoTracking()
            .Where(m => m.Id == merchantId)
            .Select(m => new { m.Id, m.Email, m.FullName, m.EmailVerified })
            .FirstOrDefaultAsync(ct);

        if (merchant is null)
        {
            return null;
        }

        var store = await db.Stores
            .AsNoTracking()
            .Where(s => s.MerchantId == merchantId)
            .Select(s => new CurrentStoreSummaryDto(s.Id, s.Name, s.Slug, s.FlatShippingFeePiasters, s.Currency))
            .FirstOrDefaultAsync(ct);

        return new CurrentMerchantDto(merchant.Id, merchant.Email, merchant.FullName, merchant.EmailVerified, store);
    }
}

public sealed class MerchantCatalogQueryService(StorologyDbContext db) : IMerchantCatalogQueryService
{
    public async Task<MerchantProductsOverviewDto> ListMerchantProductsAsync(ListMerchantProductsQuery query, CancellationToken ct = default)
    {
        var allProducts = await db.Products
            .AsNoTracking()
            .Include(p => p.Variants)
            .Where(p => p.StoreId == query.StoreId && !p.IsDeleted)
            .OrderByDescending(p => p.CreatedAtUtc)
            .ToListAsync(ct);

        var totalProducts = allProducts.Count;
        var publishedCount = allProducts.Count(p => p.IsPublished);
        var totalStock = allProducts.Sum(p => p.Variants.Sum(v => v.AvailableStock));
        var outOfStock = allProducts.Count(p => p.Variants.Sum(v => v.AvailableStock) == 0);

        IEnumerable<Product> filtered = allProducts;
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            filtered = filtered.Where(p =>
                p.Name.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                p.Variants.Any(v => v.Sku.Contains(term, StringComparison.OrdinalIgnoreCase)));
        }

        filtered = query.Status?.ToLowerInvariant() switch
        {
            "published" => filtered.Where(p => p.IsPublished),
            "draft" => filtered.Where(p => !p.IsPublished),
            "out_of_stock" => filtered.Where(p => p.Variants.Sum(v => v.AvailableStock) == 0),
            _ => filtered
        };

        filtered = query.Sort?.ToLowerInvariant() switch
        {
            "price_asc" => filtered.OrderBy(p => p.Variants.Min(v => v.PricePiasters)),
            "price_desc" => filtered.OrderByDescending(p => p.Variants.Min(v => v.PricePiasters)),
            "stock_asc" => filtered.OrderBy(p => p.Variants.Sum(v => v.AvailableStock)),
            _ => filtered.OrderByDescending(p => p.CreatedAtUtc)
        };

        var items = filtered.Select(p =>
        {
            var first = p.Variants.FirstOrDefault();
            return new MerchantProductListItemDto(
                p.Id,
                p.Name,
                p.Slug,
                p.Category,
                p.PrimaryImageUrl,
                first?.Sku ?? string.Empty,
                p.Variants.Count > 0 ? p.Variants.Min(v => v.PricePiasters) : 0,
                p.Variants.Sum(v => v.AvailableStock),
                p.Variants.Count,
                p.IsPublished,
                p.IsFeatured);
        }).ToList();

        return new MerchantProductsOverviewDto(totalProducts, publishedCount, totalStock, outOfStock, items);
    }

    public async Task<ProductDetailDto?> GetMerchantProductAsync(Guid storeId, Guid productId, CancellationToken ct = default)
    {
        var p = await db.Products
            .AsNoTracking()
            .Include(x => x.Variants)
            .FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == productId && !x.IsDeleted, ct);

        return p is null ? null : CreateProductHandler.ToDetailDto(p);
    }
}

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

                return new StorefrontCatalogDto(MapStore(store), cards);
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
                    : new StorefrontProductPageDto(MapStore(store), CreateProductHandler.ToDetailDto(product));
            },
            options: new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(2), LocalCacheExpiration = TimeSpan.FromSeconds(30) },
            tags: [$"store:{store.Id:N}"],
            cancellationToken: ct);
    }

    public async Task<StorefrontOrderStatusDto?> GetOrderStatusAsync(string storeSlug, Guid orderId, CancellationToken ct = default)
    {
        // Payment and order state is NEVER cached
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

        string? trackingToken = order.PaymentStatus == PaymentStatus.Paid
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

    private static StorefrontStoreDto MapStore(Store s) => new(
        s.Id, s.Name, s.Slug, s.Category, s.Tagline, s.Description, s.LogoUrl, s.CoverUrl,
        s.ContactPhone, s.WhatsApp, s.Governorate, s.FlatShippingFeePiasters, s.Currency,
        s.DeliveryEta, s.ReturnPolicy, s.PrivacyPolicy);
}

public sealed class MerchantOrdersQueryService(StorologyDbContext db) : IMerchantOrdersQueryService
{
    public async Task<MerchantDashboardDto> GetDashboardAsync(Guid storeId, CancellationToken ct = default)
    {
        var orders = await ListOrdersAsync(storeId, null, ct);

        var paidSales = orders
            .Where(o => o.PaymentStatus == nameof(PaymentStatus.Paid))
            .Sum(o => o.TotalPiasters);

        var completedCount = orders.Count(o => o.OrderStatus == nameof(OrderStatus.Completed));
        var needsRefundCount = orders.Count(o => o.NeedsRefund);

        var walletBalance = await db.StoreWallets.AsNoTracking()
            .Where(w => w.StoreId == storeId)
            .Select(w => (long?)w.BalancePiasters)
            .FirstOrDefaultAsync(ct) ?? 0;

        var totalCommission = await db.WalletEntries.AsNoTracking()
            .Where(e => e.StoreId == storeId && e.EntryType == WalletEntryType.OrderCommission)
            .SumAsync(e => -e.AmountPiasters, ct);

        return new MerchantDashboardDto(
            paidSales,
            orders.Count,
            completedCount,
            needsRefundCount,
            totalCommission,
            walletBalance,
            "EGP",
            orders);
    }

    public async Task<IReadOnlyList<MerchantOrderSummaryDto>> ListOrdersAsync(Guid storeId, string? status, CancellationToken ct = default)
    {
        var query = db.Orders.AsNoTracking().Where(o => o.StoreId == storeId);

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<OrderStatus>(status, true, out var parsedStatus))
        {
            query = query.Where(o => o.Status == parsedStatus);
        }

        var orders = await query
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(ct);

        var customerIds = orders.Select(o => o.CustomerId).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.StoreId == storeId && customerIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        var orderIds = orders.Select(o => o.Id).ToList();
        var shipments = await db.Shipments.AsNoTracking()
            .Where(s => s.StoreId == storeId && orderIds.Contains(s.OrderId))
            .ToDictionaryAsync(s => s.OrderId, ct);

        return orders.Select(o =>
        {
            customers.TryGetValue(o.CustomerId, out var c);
            shipments.TryGetValue(o.Id, out var s);
            return new MerchantOrderSummaryDto(
                o.Id,
                o.OrderNumber,
                c?.FullName ?? "عميل",
                c?.Phone ?? string.Empty,
                o.ShippingAddress.Governorate,
                o.Status.ToString(),
                o.PaymentStatus.ToString(),
                o.NeedsRefund,
                o.NeedsRefundReason,
                s?.Status.ToString(),
                s?.TrackingNumber,
                o.SubtotalPiasters,
                o.ShippingFeePiasters,
                o.TotalPiasters,
                o.Currency,
                o.Items.Sum(i => i.Quantity),
                o.CreatedAtUtc);
        }).ToList();
    }

    public async Task<MerchantOrderDetailDto?> GetOrderDetailAsync(Guid storeId, Guid orderId, CancellationToken ct = default)
    {
        var order = await db.Orders.AsNoTracking()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.StoreId == storeId && o.Id == orderId, ct);

        if (order is null)
        {
            return null;
        }

        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.StoreId == storeId && c.Id == order.CustomerId, ct);

        var paymentAttempt = await db.PaymentAttempts.AsNoTracking()
            .Where(a => a.StoreId == storeId && a.OrderId == orderId)
            .OrderByDescending(a => a.Status == PaymentAttemptStatus.Succeeded)
            .ThenByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        var hasVerifiedCallback = paymentAttempt is not null && await db.PaymentCallbacks.AsNoTracking()
            .AnyAsync(cb => cb.PaymentAttemptId == paymentAttempt.Id && cb.HmacValid, ct);

        var shipment = await db.Shipments.AsNoTracking()
            .Include(s => s.Events)
            .FirstOrDefaultAsync(s => s.StoreId == storeId && s.OrderId == orderId, ct);

        var variantIds = order.Items.Select(i => i.VariantId).Distinct().ToList();
        var variantStocks = await db.ProductVariants.AsNoTracking()
            .Where(v => v.StoreId == storeId && variantIds.Contains(v.Id))
            .ToDictionaryAsync(v => v.Id, v => v.StockOnHand, ct);

        var timeline = new List<OrderTimelineItemDto>
        {
            new("تم إنشاء الطلب", $"رقم الطلب {order.OrderNumber}", order.CreatedAtUtc)
        };

        if (order.PaidAtUtc.HasValue)
        {
            timeline.Add(new("تم التحقق من الدفع", $"المعاملة {paymentAttempt?.ExternalTransactionId ?? "-"}", order.PaidAtUtc.Value));
        }

        if (shipment is not null)
        {
            foreach (var ev in shipment.Events.OrderBy(e => e.OccurredAtUtc))
            {
                timeline.Add(new(ev.TitleAr, ev.DescriptionAr, ev.OccurredAtUtc));
            }
        }

        if (order.CompletedAtUtc.HasValue)
        {
            timeline.Add(new("اكتمل الطلب", "تم تسليم الشحنة وإغلاق الطلب بنجاح.", order.CompletedAtUtc.Value));
        }

        return new MerchantOrderDetailDto(
            order.Id,
            order.OrderNumber,
            order.Status.ToString(),
            order.PaymentStatus.ToString(),
            order.NeedsRefund,
            order.NeedsRefundReason,
            order.SubtotalPiasters,
            order.ShippingFeePiasters,
            order.TotalPiasters,
            order.Currency,
            customer?.FullName ?? "عميل",
            customer?.Phone ?? string.Empty,
            customer?.AltPhone,
            customer?.Email,
            order.ShippingAddress.Governorate,
            order.ShippingAddress.Area,
            order.ShippingAddress.Street,
            order.ShippingAddress.Building,
            order.ShippingAddress.Floor,
            order.ShippingAddress.Apartment,
            order.ShippingAddress.DeliveryNotes,
            paymentAttempt?.Provider,
            paymentAttempt?.ExternalTransactionId,
            hasVerifiedCallback,
            shipment?.Id,
            shipment?.TrackingNumber,
            shipment?.Carrier,
            shipment?.Status.ToString(),
            order.CreatedAtUtc,
            order.PaidAtUtc,
            order.CompletedAtUtc,
            order.Items.Select(i => new MerchantOrderItemDto(
                i.Id,
                i.ProductId,
                i.VariantId,
                i.ProductNameSnapshot,
                i.VariantLabelSnapshot,
                i.SkuSnapshot,
                i.UnitPricePiasters,
                i.Quantity,
                i.LineTotalPiasters,
                variantStocks.GetValueOrDefault(i.VariantId, 0))).ToList(),
            timeline.OrderBy(t => t.OccurredAtUtc).ToList());
    }
}

public sealed class TrackingQueryService(StorologyDbContext db) : ITrackingQueryService
{
    public async Task<IReadOnlyList<StoreShipmentDto>> ListStoreShipmentsAsync(Guid storeId, CancellationToken ct = default)
    {
        var shipments = await db.Shipments.AsNoTracking()
            .Include(s => s.Events)
            .Where(s => s.StoreId == storeId)
            .OrderByDescending(s => s.CreatedAtUtc)
            .ToListAsync(ct);

        var orderIds = shipments.Select(s => s.OrderId).ToList();
        var orders = await db.Orders.AsNoTracking()
            .Where(o => o.StoreId == storeId && orderIds.Contains(o.Id))
            .ToDictionaryAsync(o => o.Id, ct);

        var customerIds = orders.Values.Select(o => o.CustomerId).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.StoreId == storeId && customerIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        return shipments.Select(s =>
        {
            orders.TryGetValue(s.OrderId, out var o);
            Customer? c = null;
            if (o is not null) customers.TryGetValue(o.CustomerId, out c);

            return new StoreShipmentDto(
                s.Id,
                s.OrderId,
                o?.OrderNumber ?? string.Empty,
                c?.FullName ?? "عميل",
                o?.ShippingAddress.Governorate ?? string.Empty,
                s.Carrier,
                s.TrackingNumber,
                s.Status.ToString(),
                o?.Status.ToString() ?? string.Empty,
                s.CreatedAtUtc,
                s.EtaFromUtc,
                s.EtaToUtc,
                s.Events.OrderBy(e => e.OccurredAtUtc)
                    .Select(e => new ShipmentEventDto(e.Status.ToString(), e.TitleAr, e.DescriptionAr, e.OccurredAtUtc))
                    .ToList());
        }).ToList();
    }

    public async Task<(Guid StoreId, Guid OrderId, string OrderNumber, string TrackingNumber)?> FindForTrackingLookupAsync(
        string storeSlug,
        string code,
        string normalizedPhone,
        CancellationToken ct = default)
    {
        var storeId = await db.Stores.AsNoTracking()
            .Where(s => s.Slug == storeSlug)
            .Select(s => (Guid?)s.Id)
            .FirstOrDefaultAsync(ct);

        if (!storeId.HasValue)
        {
            return null;
        }

        var normalizedCode = code.Trim().ToUpperInvariant();

        var shipmentMatch = await db.Shipments.AsNoTracking()
            .Where(s => s.StoreId == storeId.Value && EF.Functions.ILike(s.TrackingNumber, normalizedCode))
            .FirstOrDefaultAsync(ct);

        Order? order = shipmentMatch is not null
            ? await db.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.StoreId == storeId.Value && o.Id == shipmentMatch.OrderId, ct)
            : await db.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.StoreId == storeId.Value && EF.Functions.ILike(o.OrderNumber, normalizedCode), ct);

        if (order is null)
        {
            return null;
        }

        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.StoreId == storeId.Value && c.Id == order.CustomerId, ct);

        if (customer is null || !string.Equals(customer.Phone, normalizedPhone, StringComparison.Ordinal))
        {
            return null;
        }

        var shipment = shipmentMatch ?? await db.Shipments.AsNoTracking()
            .FirstOrDefaultAsync(s => s.StoreId == storeId.Value && s.OrderId == order.Id, ct);

        return (storeId.Value, order.Id, order.OrderNumber, shipment?.TrackingNumber ?? string.Empty);
    }

    public async Task<PublicTrackingDto?> GetPublicTrackingAsync(Guid storeId, Guid orderId, CancellationToken ct = default)
    {
        var store = await db.Stores.AsNoTracking().FirstOrDefaultAsync(s => s.Id == storeId, ct);
        var order = await db.Orders.AsNoTracking().Include(o => o.Items).FirstOrDefaultAsync(o => o.StoreId == storeId && o.Id == orderId, ct);
        var shipment = await db.Shipments.AsNoTracking().Include(s => s.Events).FirstOrDefaultAsync(s => s.StoreId == storeId && s.OrderId == orderId, ct);

        if (store is null || order is null || shipment is null)
        {
            return null;
        }

        var customer = await db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.StoreId == storeId && c.Id == order.CustomerId, ct);

        return new PublicTrackingDto(
            store.Name,
            store.Slug,
            store.ContactPhone,
            order.Id,
            order.OrderNumber,
            order.Status.ToString(),
            shipment.TrackingNumber,
            shipment.Carrier,
            shipment.Status.ToString(),
            order.Items.Sum(i => i.UnitWeightGrams * i.Quantity),
            customer?.FullName ?? "عميل",
            order.ShippingAddress.Governorate,
            order.SubtotalPiasters,
            order.ShippingFeePiasters,
            order.TotalPiasters,
            order.Currency,
            shipment.EtaFromUtc,
            shipment.EtaToUtc,
            shipment.Events.OrderByDescending(e => e.OccurredAtUtc)
                .Select(e => new ShipmentEventDto(e.Status.ToString(), e.TitleAr, e.DescriptionAr, e.OccurredAtUtc))
                .ToList(),
            order.Items.Select(i => new PublicTrackingItemDto(i.ProductNameSnapshot, i.VariantLabelSnapshot, i.Quantity, i.LineTotalPiasters)).ToList());
    }
}

public sealed class MerchantWalletQueryService(StorologyDbContext db) : IMerchantWalletQueryService
{
    public async Task<MerchantWalletDto> GetWalletAsync(Guid storeId, CancellationToken ct = default)
    {
        var balance = await db.StoreWallets.AsNoTracking()
            .Where(w => w.StoreId == storeId)
            .Select(w => (long?)w.BalancePiasters)
            .FirstOrDefaultAsync(ct) ?? 0;

        var entries = await db.WalletEntries.AsNoTracking()
            .Where(e => e.StoreId == storeId)
            .OrderByDescending(e => e.CreatedAtUtc)
            .Select(e => new WalletEntryDto(
                e.Id,
                e.OrderId,
                e.EntryType.ToString(),
                e.AmountPiasters,
                e.BalanceAfterPiasters,
                e.DescriptionAr,
                e.CreatedAtUtc))
            .ToListAsync(ct);

        var totalCommissions = entries
            .Where(e => e.EntryType == nameof(WalletEntryType.OrderCommission))
            .Sum(e => -e.AmountPiasters);

        return new MerchantWalletDto(balance, totalCommissions, 1.0m, "EGP", entries);
    }
}
