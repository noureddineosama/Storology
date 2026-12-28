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
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.BackgroundJobs;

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
