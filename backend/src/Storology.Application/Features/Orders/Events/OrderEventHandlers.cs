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
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;

namespace Storology.Application.Features.Orders.Events;

public sealed class OrderPlacedEventHandler(IRealtimeNotifier realtime)
{
    public Task Handle(OrderPlacedEvent evt, CancellationToken ct) =>
        realtime.NotifyOrderPlacedAsync(evt.StoreId, evt.OrderId, evt.OrderNumber, ct);
}

/// <summary>
/// On OrderConfirmed:
/// 1. Creates mock Shipment (MSH-yyyyMMdd-####, Status = Created) if not already created.
/// 2. Acquires per-store row lock (FOR UPDATE) on store_wallets and records 1% commission once.
/// 3. Per D-06: Order STAYS Confirmed until merchant clicks Prepare or Shipment is PickedUp.
/// </summary>
public sealed class OrderConfirmedEventHandler(
    IShipmentRepository shipments,
    IShippingProvider shippingProvider,
    IStoreWalletRepository wallets,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task Handle(OrderConfirmedEvent evt, CancellationToken ct)
    {
        var now = clock.UtcNow;

        var existingShipment = await shipments.GetByOrderIdAsync(evt.StoreId, evt.OrderId, ct);
        if (existingShipment is null)
        {
            var trackingNumber = await shippingProvider.CreateTrackingNumberAsync(evt.StoreId, evt.OrderId, ct);
            var shipment = Shipment.Create(evt.StoreId, evt.OrderId, trackingNumber, shippingProvider.CarrierName, now);
            shipments.Add(shipment);
        }

        if (!await wallets.CommissionEntryExistsAsync(evt.OrderId, ct))
        {
            var wallet = await wallets.GetForUpdateAsync(evt.StoreId, ct);
            if (wallet is null)
            {
                var (created, seedEntry) = StoreWallet.CreateWithSeedBalance(evt.StoreId, 10_000, now);
                wallets.AddWallet(created);
                wallets.AddEntry(seedEntry);
                wallet = created;
            }

            var commissionEntry = wallet.DebitOrderCommission(evt.OrderId, evt.OrderNumber, evt.TotalPiasters, now);
            wallets.AddEntry(commissionEntry);
        }

        await uow.CommitAsync(ct);
    }
}

public sealed class ShipmentStatusChangedEventHandler(
    IOrderRepository orders,
    IRealtimeNotifier realtime,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task Handle(ShipmentStatusChangedEvent evt, CancellationToken ct)
    {
        var order = await orders.GetByIdWithItemsAsync(evt.StoreId, evt.OrderId, ct);
        if (order is null)
        {
            return;
        }

        var now = clock.UtcNow;
        var changed = false;

        if (evt.NewStatus is ShipmentStatus.PickedUp or ShipmentStatus.InTransit or ShipmentStatus.OutForDelivery
            && order.Status is OrderStatus.Confirmed or OrderStatus.Processing)
        {
            if (order.MarkShipped(now).IsSuccess)
            {
                changed = true;
            }
        }
        else if (evt.NewStatus == ShipmentStatus.Delivered)
        {
            if (order.Status is OrderStatus.Confirmed or OrderStatus.Processing)
            {
                order.MarkShipped(now);
            }

            if (order.MarkCompleted(now).IsSuccess)
            {
                changed = true;
            }
        }

        if (changed)
        {
            await uow.CommitAsync(ct);
        }

        await realtime.NotifyShipmentStatusChangedAsync(
            evt.StoreId,
            evt.OrderId,
            evt.ShipmentId,
            evt.NewStatus.ToString(),
            order.Status.ToString(),
            ct);
    }
}
