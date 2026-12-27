using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Enums;

namespace Storology.Infrastructure.BackgroundJobs;

public sealed class ReservationExpiryBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<ReservationExpiryBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(TimeSpan.FromSeconds(60), stoppingToken);
                await SweepExpiredReservationsAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error while sweeping expired stock reservations.");
            }
        }
    }

    public async Task SweepExpiredReservationsAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var reservations = scope.ServiceProvider.GetRequiredService<IStockReservationRepository>();
        var orders = scope.ServiceProvider.GetRequiredService<IOrderRepository>();
        var uow = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        var now = clock.UtcNow;
        var expired = await reservations.GetExpiredActiveAsync(now, 50, ct);
        if (expired.Count == 0)
        {
            return;
        }

        foreach (var group in expired.GroupBy(r => (r.StoreId, r.OrderId)))
        {
            foreach (var r in group)
            {
                await reservations.ReleaseVariantStockAtomicAsync(r.StoreId, r.VariantId, r.Quantity, ct);
                r.MarkExpired();
            }

            var order = await orders.GetByIdWithItemsAsync(group.Key.StoreId, group.Key.OrderId, ct);
            if (order is not null && order.Status == OrderStatus.PendingPayment && order.PaymentStatus != PaymentStatus.Paid)
            {
                order.CancelExpired(now);
            }
        }

        await uow.CommitAsync(ct);
    }
}
