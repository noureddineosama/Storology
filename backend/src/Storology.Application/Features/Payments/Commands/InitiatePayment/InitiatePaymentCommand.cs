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
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using Storology.Application.Features.Checkout.Commands.PlaceCheckoutOrder;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Application.Features.Payments.Dtos;

namespace Storology.Application.Features.Payments.Commands.InitiatePayment;

public sealed record InitiatePaymentCommand(
    string StoreSlug,
    Guid OrderId,
    string IdempotencyKey,
    string StorefrontBaseUrl,
    string PublicApiBaseUrl);

public sealed class InitiatePaymentValidator : AbstractValidator<InitiatePaymentCommand>
{
    public InitiatePaymentValidator()
    {
        RuleFor(x => x.StoreSlug).NotEmpty();
        RuleFor(x => x.OrderId).NotEmpty();
        RuleFor(x => x.IdempotencyKey).NotEmpty().MaximumLength(128);
    }
}

public sealed class InitiatePaymentHandler(
    IStoreRepository stores,
    IStorePaymentSettingsRepository paymentSettings,
    IOrderRepository orders,
    IStockReservationRepository reservations,
    IPaymentAttemptRepository attempts,
    IIdempotencyRepository idempotency,
    IPaymentGatewayResolver gatewayResolver,
    IUnitOfWork uow,
    IClock clock)
{
    private const string IdempotencyScope = "PaymentAttempt";

    public async Task<Result<InitiatePaymentResult>> Handle(InitiatePaymentCommand cmd, CancellationToken ct)
    {
        var store = await stores.GetBySlugAsync(cmd.StoreSlug.Trim().ToLowerInvariant(), ct);
        if (store is null)
        {
            return Error.NotFound("store.not_found", "المتجر غير موجود.");
        }

        var requestHash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes($"{store.Id}:{cmd.OrderId}")));
        var existingIdem = await idempotency.GetAsync(store.Id, IdempotencyScope, cmd.IdempotencyKey, ct);
        if (existingIdem is not null)
        {
            if (!string.Equals(existingIdem.RequestHash, requestHash, StringComparison.Ordinal))
            {
                return Error.Conflict("idempotency.mismatch", "مفتاح العملية مستخدم لطلب آخر.");
            }

            var cached = JsonSerializer.Deserialize<InitiatePaymentResult>(existingIdem.ResponseBodyJson);
            return cached is not null
                ? cached
                : Error.Failure("idempotency.corrupt", "تعذر استرجاع محاولة الدفع السابقة.");
        }

        var settings = await paymentSettings.GetByStoreIdAsync(store.Id, ct);
        if (settings is not null && !settings.PaymobCardEnabled)
        {
            return Error.Conflict("payment.disabled", "الدفع بالبطاقة غير مفعّل في هذا المتجر.");
        }

        var order = await orders.GetByIdWithItemsAsync(store.Id, cmd.OrderId, ct);
        if (order is null)
        {
            return Error.NotFound("order.not_found", "الطلب غير موجود.");
        }

        var now = clock.UtcNow;
        var retryResult = order.BeginPaymentRetry(now);
        if (retryResult.IsFailure)
        {
            return retryResult.Error;
        }

        // Ensure active stock reservations exist (re-reserve if this is a retry after a failed payment released stock)
        var orderReservations = await reservations.GetByOrderIdAsync(store.Id, order.Id, ct);
        var hasActiveValidReservations = orderReservations.Any(r => r.Status == StockReservationStatus.Active && r.ExpiresAtUtc > now);
        if (!hasActiveValidReservations)
        {
            var reReserved = new List<(Guid VariantId, int Quantity)>();
            foreach (var item in order.Items)
            {
                var ok = await reservations.TryReserveVariantStockAtomicAsync(store.Id, item.VariantId, item.Quantity, ct);
                if (!ok)
                {
                    foreach (var prev in reReserved)
                    {
                        await reservations.ReleaseVariantStockAtomicAsync(store.Id, prev.VariantId, prev.Quantity, ct);
                    }

                    return Error.Conflict("stock.insufficient", "نفدت الكمية المطلوبة من المخزون ولا يمكن إعادة الدفع.");
                }

                reReserved.Add((item.VariantId, item.Quantity));
            }

            foreach (var item in reReserved)
            {
                reservations.Add(StockReservation.Create(store.Id, order.Id, item.VariantId, item.Quantity, now, PlaceCheckoutOrderHandler.ReservationTtl));
            }
        }

        var gateway = await gatewayResolver.ResolveForStoreAsync(store.Id, ct);
        var attempt = PaymentAttempt.Create(store.Id, order.Id, gateway.ProviderName, order.TotalPiasters, order.Currency, now);
        attempts.Add(attempt);

        var redirectUrl = $"{cmd.StorefrontBaseUrl.TrimEnd('/')}/store/{store.Slug}/payment?orderId={order.Id}&attemptId={attempt.Id}";
        var notificationUrl = $"{cmd.PublicApiBaseUrl.TrimEnd('/')}/api/webhooks/{gateway.ProviderName.ToLowerInvariant()}";

        var sessionResult = await gateway.CreatePaymentSessionAsync(
            new PaymentGatewaySessionRequest(
                store.Id,
                order.Id,
                attempt.Id,
                order.OrderNumber,
                order.TotalPiasters,
                order.Currency,
                "Storology Customer",
                "01000000000",
                store.ContactEmail,
                store.Slug,
                redirectUrl,
                notificationUrl),
            ct);

        if (sessionResult.IsFailure)
        {
            return sessionResult.Error;
        }

        attempt.AttachGatewaySession(sessionResult.Value.ExternalIntentionId, sessionResult.Value.CheckoutUrl, now);

        var response = new InitiatePaymentResult(
            attempt.Id,
            sessionResult.Value.Provider,
            sessionResult.Value.CheckoutUrl,
            sessionResult.Value.IsFakeGateway);

        idempotency.Add(IdempotencyRecord.Create(
            store.Id,
            IdempotencyScope,
            cmd.IdempotencyKey,
            requestHash,
            200,
            JsonSerializer.Serialize(response),
            now,
            TimeSpan.FromHours(24)));

        await uow.CommitAsync(ct);
        return response;
    }
}
