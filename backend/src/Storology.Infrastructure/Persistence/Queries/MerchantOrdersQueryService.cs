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
using Storology.Application.Common.Models;
using Storology.Application.Features.Checkout.Dtos;
using Storology.Application.Features.Orders.Commands.PrepareOrder;
using Storology.Application.Features.Orders.Dtos;

namespace Storology.Infrastructure.Persistence.Queries;

public sealed class MerchantOrdersQueryService(StorologyDbContext db) : IMerchantOrdersQueryService
{
    public async Task<MerchantDashboardDto> GetDashboardAsync(Guid storeId, CancellationToken ct = default)
    {
        var storeOrders = db.Orders.AsNoTracking().Where(o => o.StoreId == storeId);
        var totalOrders = await storeOrders.CountAsync(ct);
        var paidSales = await storeOrders
            .Where(o => o.PaymentStatus == PaymentStatus.Paid)
            .SumAsync(o => (long?)o.TotalPiasters, ct) ?? 0;
        var completedCount = await storeOrders.CountAsync(o => o.Status == OrderStatus.Completed, ct);
        var needsRefundCount = await storeOrders.CountAsync(o => o.NeedsRefund, ct);

        var recentOrders = await ListOrdersAsync(storeId, null, new PaginationParams(1, 50), ct);

        var walletBalance = await db.StoreWallets.AsNoTracking()
            .Where(w => w.StoreId == storeId)
            .Select(w => (long?)w.BalancePiasters)
            .FirstOrDefaultAsync(ct) ?? 0;

        var totalCommission = await db.WalletEntries.AsNoTracking()
            .Where(e => e.StoreId == storeId && e.EntryType == WalletEntryType.OrderCommission)
            .SumAsync(e => -e.AmountPiasters, ct);

        return new MerchantDashboardDto(
            paidSales,
            totalOrders,
            completedCount,
            needsRefundCount,
            totalCommission,
            walletBalance,
            "EGP",
            recentOrders.Items);
    }

    public async Task<PagedResult<MerchantOrderSummaryDto>> ListOrdersAsync(
        Guid storeId,
        string? status,
        PaginationParams pagination,
        CancellationToken ct = default)
    {
        var query = db.Orders.AsNoTracking().Where(o => o.StoreId == storeId);

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<OrderStatus>(status, true, out var parsedStatus))
        {
            query = query.Where(o => o.Status == parsedStatus);
        }

        var totalCount = await query.CountAsync(ct);

        var orders = await query
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAtUtc)
            .Skip(pagination.Skip)
            .Take(pagination.PageSize)
            .ToListAsync(ct);

        var customerIds = orders.Select(o => o.CustomerId).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.StoreId == storeId && customerIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        var orderIds = orders.Select(o => o.Id).ToList();
        var shipments = await db.Shipments.AsNoTracking()
            .Where(s => s.StoreId == storeId && orderIds.Contains(s.OrderId))
            .ToDictionaryAsync(s => s.OrderId, ct);

        var items = orders.Select(o =>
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

        return PagedResult.Create(items, pagination, totalCount);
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
