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

namespace Storology.Application.Features.Payments.Events;

public sealed class PaymentSucceededEventHandler(
    IOrderRepository orders,
    IStoreRepository stores,
    IStockReservationRepository reservations,
    ICatalogCacheInvalidator cacheInvalidator,
    IRealtimeNotifier realtime,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task Handle(PaymentSucceededEvent evt, CancellationToken ct)
    {
        var order = await orders.GetByIdWithItemsAsync(evt.StoreId, evt.OrderId, ct);
        if (order is null)
        {
            return;
        }

        var now = clock.UtcNow;

        // If already Paid -> let domain record duplicate payment & flag NeedsRefund (D-11), without touching stock again
        if (order.PaymentStatus == PaymentStatus.Paid)
        {
            order.ApplyVerifiedPayment(evt.PaymentAttemptId, stockSecured: true, now);
            await uow.CommitAsync(ct);
            await realtime.NotifyPaymentStatusChangedAsync(order.StoreId, order.Id, order.PaymentStatus.ToString(), order.Status.ToString(), ct);
            return;
        }

        // Check active stock reservations for this order
        var orderReservations = await reservations.GetByOrderIdAsync(evt.StoreId, evt.OrderId, ct);
        var activeReservations = orderReservations.Where(r => r.Status == StockReservationStatus.Active).ToList();

        bool stockSecured;
        if (activeReservations.Count > 0)
        {
            foreach (var r in activeReservations)
            {
                await reservations.CommitVariantStockAtomicAsync(evt.StoreId, r.VariantId, r.Quantity, ct);
                r.MarkCommitted();
            }

            stockSecured = true;
        }
        else
        {
            // Late payment arrived after expiry/cancellation/failure -> attempt atomic re-reservation & immediate commit
            var reReserved = new List<(Guid VariantId, int Quantity)>();
            var allSecured = true;
            foreach (var item in order.Items)
            {
                var ok = await reservations.TryReserveVariantStockAtomicAsync(evt.StoreId, item.VariantId, item.Quantity, ct);
                if (!ok)
                {
                    allSecured = false;
                    break;
                }

                reReserved.Add((item.VariantId, item.Quantity));
            }

            if (allSecured)
            {
                foreach (var item in reReserved)
                {
                    await reservations.CommitVariantStockAtomicAsync(evt.StoreId, item.VariantId, item.Quantity, ct);
                }

                stockSecured = true;
            }
            else
            {
                foreach (var item in reReserved)
                {
                    await reservations.ReleaseVariantStockAtomicAsync(evt.StoreId, item.VariantId, item.Quantity, ct);
                }

                stockSecured = false;
            }
        }

        order.ApplyVerifiedPayment(evt.PaymentAttemptId, stockSecured, now);
        await uow.CommitAsync(ct);

        var store = await stores.GetByIdAsync(evt.StoreId, ct);
        if (store is not null)
        {
            await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);
        }

        await realtime.NotifyPaymentStatusChangedAsync(order.StoreId, order.Id, order.PaymentStatus.ToString(), order.Status.ToString(), ct);
    }
}

public sealed class PaymentFailedEventHandler(
    IOrderRepository orders,
    IStoreRepository stores,
    IStockReservationRepository reservations,
    ICatalogCacheInvalidator cacheInvalidator,
    IRealtimeNotifier realtime,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task Handle(PaymentFailedEvent evt, CancellationToken ct)
    {
        var order = await orders.GetByIdWithItemsAsync(evt.StoreId, evt.OrderId, ct);
        if (order is null || order.PaymentStatus == PaymentStatus.Paid)
        {
            return;
        }

        var activeReservations = (await reservations.GetByOrderIdAsync(evt.StoreId, evt.OrderId, ct))
            .Where(r => r.Status == StockReservationStatus.Active)
            .ToList();

        foreach (var r in activeReservations)
        {
            await reservations.ReleaseVariantStockAtomicAsync(evt.StoreId, r.VariantId, r.Quantity, ct);
            r.MarkReleased();
        }

        order.MarkPaymentFailed(clock.UtcNow);
        await uow.CommitAsync(ct);

        var store = await stores.GetByIdAsync(evt.StoreId, ct);
        if (store is not null)
        {
            await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);
        }

        await realtime.NotifyPaymentStatusChangedAsync(order.StoreId, order.Id, order.PaymentStatus.ToString(), order.Status.ToString(), ct);
    }
}
