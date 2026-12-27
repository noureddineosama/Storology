using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Common;
using Storology.Domain.Enums;
using Storology.Domain.Events;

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

public sealed class PaymentReconciliationBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<PaymentReconciliationBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);
                await ReconcilePendingAttemptsAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error while reconciling stale pending payment attempts.");
            }
        }
    }

    public async Task ReconcilePendingAttemptsAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var attempts = scope.ServiceProvider.GetRequiredService<IPaymentAttemptRepository>();
        var resolver = scope.ServiceProvider.GetRequiredService<IPaymentGatewayResolver>();
        var uow = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        var now = clock.UtcNow;
        var stale = await attempts.GetStalePendingAsync(now.AddMinutes(-2), 25, ct);
        if (stale.Count == 0)
        {
            return;
        }

        foreach (var attempt in stale)
        {
            var gateway = resolver.ResolveByProviderName(attempt.Provider);
            if (gateway is null)
            {
                continue;
            }

            var inquiry = await gateway.InquireAttemptAsync(attempt.StoreId, attempt.Id, attempt.ExternalTransactionId, ct);
            if (inquiry.IsFailure || !inquiry.Value.Found || inquiry.Value.IsPending)
            {
                continue;
            }

            var v = inquiry.Value;
            if (v.AmountPiasters != attempt.AmountPiasters ||
                !string.Equals(v.Currency, attempt.Currency, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (v.IsSuccess)
            {
                attempt.MarkSucceeded(v.ExternalTransactionId ?? $"inq_{attempt.Id:N}", now);
                await uow.PublishAsync(
                    new PaymentSucceededEvent(
                        attempt.StoreId,
                        attempt.OrderId,
                        attempt.Id,
                        attempt.Provider,
                        attempt.ExternalTransactionId!,
                        v.AmountPiasters,
                        now),
                    ct);
            }
            else
            {
                attempt.MarkFailed(v.ExternalTransactionId, v.FailureReason, now);
                await uow.PublishAsync(
                    new PaymentFailedEvent(
                        attempt.StoreId,
                        attempt.OrderId,
                        attempt.Id,
                        attempt.Provider,
                        v.FailureReason,
                        now),
                    ct);
            }
        }

        await uow.CommitAsync(ct);
    }
}
