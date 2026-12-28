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
using Storology.Application.Common.Mappings;
using Storology.Application.Features.Shipping.Commands.AdvanceShipment;
using Storology.Application.Features.Shipping.Dtos;

namespace Storology.Infrastructure.Persistence.Queries;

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
                    .Select(e => e.ToShipmentEventDto())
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

        var order = shipmentMatch is not null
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
                .Select(e => e.ToShipmentEventDto())
                .ToList(),
            order.Items.Select(i => new PublicTrackingItemDto(i.ProductNameSnapshot, i.VariantLabelSnapshot, i.Quantity, i.LineTotalPiasters)).ToList());
    }
}
