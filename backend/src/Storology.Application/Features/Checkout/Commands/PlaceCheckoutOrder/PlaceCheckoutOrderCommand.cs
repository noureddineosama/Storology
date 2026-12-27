using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;
using Storology.Domain.Entities;
using Storology.Domain.ValueObjects;

namespace Storology.Application.Features.Checkout.Commands.PlaceCheckoutOrder;

public sealed record CheckoutItemInput(Guid VariantId, int Quantity);

public sealed record PlaceCheckoutOrderCommand(
    string StoreSlug,
    string IdempotencyKey,
    IReadOnlyList<CheckoutItemInput> Items,
    string CustomerName,
    string CustomerPhone,
    string? CustomerAltPhone,
    string? CustomerEmail,
    string Governorate,
    string Area,
    string Street,
    string? Building,
    string? Floor,
    string? Apartment,
    string? DeliveryNotes);

public sealed record PlaceCheckoutOrderResult(
    Guid OrderId,
    string OrderNumber,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    string OrderStatus,
    string PaymentStatus);

public sealed class PlaceCheckoutOrderValidator : AbstractValidator<PlaceCheckoutOrderCommand>
{
    public PlaceCheckoutOrderValidator()
    {
        RuleFor(x => x.StoreSlug).NotEmpty();
        RuleFor(x => x.IdempotencyKey).NotEmpty().MaximumLength(128);
        RuleFor(x => x.Items).NotEmpty().WithMessage("ط§ظ„ط³ظ„ط© ظپط§ط±ط؛ط©.");
        RuleForEach(x => x.Items).ChildRules(i =>
        {
            i.RuleFor(x => x.VariantId).NotEmpty();
            i.RuleFor(x => x.Quantity).GreaterThan(0).LessThanOrEqualTo(100);
        });
        RuleFor(x => x.CustomerName).NotEmpty().MinimumLength(3).MaximumLength(160);
        RuleFor(x => x.CustomerPhone).NotEmpty().Matches(@"^01[0-9]{9}$").WithMessage("ط±ظ‚ظ… ط§ظ„ظ…ظˆط¨ط§ظٹظ„ ط§ظ„ظ…طµط±ظٹ ط؛ظٹط± طµط­ظٹط­ (ظ…ط«ط§ظ„: 01012345678).");
        RuleFor(x => x.Governorate).NotEmpty().MaximumLength(80);
        RuleFor(x => x.Street).NotEmpty().MinimumLength(3).MaximumLength(250);
    }
}

public sealed class PlaceCheckoutOrderHandler(
    IStoreRepository stores,
    IProductRepository products,
    IStockReservationRepository reservations,
    ICustomerRepository customers,
    IOrderRepository orders,
    IIdempotencyRepository idempotency,
    ICatalogCacheInvalidator cacheInvalidator,
    IUnitOfWork uow,
    IClock clock)
{
    private const string IdempotencyScope = "Checkout";
    public static readonly TimeSpan ReservationTtl = TimeSpan.FromMinutes(15);

    public async Task<Result<PlaceCheckoutOrderResult>> Handle(PlaceCheckoutOrderCommand cmd, CancellationToken ct)
    {
        var store = await stores.GetBySlugAsync(cmd.StoreSlug.Trim().ToLowerInvariant(), ct);
        if (store is null)
        {
            return Error.NotFound("store.not_found", "ط§ظ„ظ…طھط¬ط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯.");
        }

        var requestHash = ComputeRequestHash(cmd);
        var existingIdem = await idempotency.GetAsync(store.Id, IdempotencyScope, cmd.IdempotencyKey, ct);
        if (existingIdem is not null)
        {
            if (!string.Equals(existingIdem.RequestHash, requestHash, StringComparison.Ordinal))
            {
                return Error.Conflict("idempotency.mismatch", "طھظ… ط§ط³طھط®ط¯ط§ظ… ظ†ظپط³ ظ…ظپطھط§ط­ ط§ظ„ط¹ظ…ظ„ظٹط© (Idempotency-Key) ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ظ…ط®طھظ„ظپط©.");
            }

            var cached = JsonSerializer.Deserialize<PlaceCheckoutOrderResult>(existingIdem.ResponseBodyJson);
            return cached is not null
                ? cached
                : Error.Failure("idempotency.corrupt", "طھط¹ط°ط± ط§ط³طھط±ط¬ط§ط¹ ظ†طھظٹط¬ط© ط§ظ„ط·ظ„ط¨ ط§ظ„ط³ط§ط¨ظ‚.");
        }

        // Consolidate duplicate variant lines
        var groupedItems = cmd.Items
            .GroupBy(i => i.VariantId)
            .Select(g => (VariantId: g.Key, Quantity: g.Sum(x => x.Quantity)))
            .ToList();

        var variantIds = groupedItems.Select(x => x.VariantId).ToList();
        var variants = await products.GetVariantsByIdsAsync(store.Id, variantIds, ct);
        if (variants.Count != variantIds.Count)
        {
            return Error.NotFound("catalog.variant_not_found", "ط¨ط¹ط¶ ط§ظ„ظ…ظ†طھط¬ط§طھ ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط© ظپظٹ ظ‡ط°ط§ ط§ظ„ظ…طھط¬ط±.");
        }

        var variantMap = variants.ToDictionary(v => v.Id);
        var productMap = new Dictionary<Guid, Product>();
        foreach (var v in variants)
        {
            if (!productMap.ContainsKey(v.ProductId))
            {
                var p = await products.GetByIdWithVariantsAsync(store.Id, v.ProductId, ct);
                if (p is null || !p.IsPublished || p.IsDeleted)
                {
                    return Error.Conflict("catalog.product_unavailable", "ط£ط­ط¯ ط§ظ„ظ…ظ†طھط¬ط§طھ ظ„ظ… ظٹط¹ط¯ ظ…طھط§ط­ظ‹ط§ ظ„ظ„ط¨ظٹط¹.");
                }

                productMap[v.ProductId] = p;
            }
        }

        // Atomically reserve stock per variant (conditional SQL update)
        var reservedSoFar = new List<(Guid VariantId, int Quantity)>();
        foreach (var item in groupedItems)
        {
            var ok = await reservations.TryReserveVariantStockAtomicAsync(store.Id, item.VariantId, item.Quantity, ct);
            if (!ok)
            {
                foreach (var prev in reservedSoFar)
                {
                    await reservations.ReleaseVariantStockAtomicAsync(store.Id, prev.VariantId, prev.Quantity, ct);
                }

                return Error.Conflict("stock.insufficient", "ط§ظ„ظƒظ…ظٹط© ط§ظ„ظ…ط·ظ„ظˆط¨ط© ط؛ظٹط± ظ…طھظˆظپط±ط© ظپظٹ ط§ظ„ظ…ط®ط²ظˆظ† ط­ط§ظ„ظٹظ‹ط§.");
            }

            reservedSoFar.Add(item);
        }

        var now = clock.UtcNow;
        var normalizedPhone = Customer.NormalizePhone(cmd.CustomerPhone);
        var customer = await customers.FindByPhoneAsync(store.Id, normalizedPhone, ct);
        if (customer is null)
        {
            customer = Customer.Create(store.Id, cmd.CustomerName, cmd.CustomerPhone, cmd.CustomerAltPhone, cmd.CustomerEmail, now);
            customers.Add(customer);
        }

        var orderItems = new List<OrderItem>();
        foreach (var item in groupedItems)
        {
            var variant = variantMap[item.VariantId];
            var product = productMap[variant.ProductId];
            var itemResult = OrderItem.Create(
                store.Id,
                product.Id,
                variant.Id,
                product.Name,
                variant.DisplayLabel,
                variant.Sku,
                variant.PricePiasters,
                item.Quantity,
                variant.WeightGrams);

            if (itemResult.IsFailure)
            {
                foreach (var prev in reservedSoFar)
                {
                    await reservations.ReleaseVariantStockAtomicAsync(store.Id, prev.VariantId, prev.Quantity, ct);
                }

                return itemResult.Error;
            }

            orderItems.Add(itemResult.Value);
        }

        var orderNumber = await orders.GenerateNextOrderNumberAsync(store.Id, ct);
        var address = new ShippingAddress(
            cmd.Governorate.Trim(),
            cmd.Area?.Trim() ?? string.Empty,
            cmd.Street.Trim(),
            cmd.Building?.Trim(),
            cmd.Floor?.Trim(),
            cmd.Apartment?.Trim(),
            cmd.DeliveryNotes?.Trim());

        var orderResult = Order.Create(
            store.Id,
            orderNumber,
            customer.Id,
            orderItems,
            store.FlatShippingFeePiasters,
            address,
            now);

        if (orderResult.IsFailure)
        {
            foreach (var prev in reservedSoFar)
            {
                await reservations.ReleaseVariantStockAtomicAsync(store.Id, prev.VariantId, prev.Quantity, ct);
            }

            return orderResult.Error;
        }

        var order = orderResult.Value;
        orders.Add(order);

        foreach (var item in reservedSoFar)
        {
            reservations.Add(StockReservation.Create(store.Id, order.Id, item.VariantId, item.Quantity, now, ReservationTtl));
        }

        var response = new PlaceCheckoutOrderResult(
            order.Id,
            order.OrderNumber,
            order.SubtotalPiasters,
            order.ShippingFeePiasters,
            order.TotalPiasters,
            order.Currency,
            order.Status.ToString(),
            order.PaymentStatus.ToString());

        idempotency.Add(IdempotencyRecord.Create(
            store.Id,
            IdempotencyScope,
            cmd.IdempotencyKey,
            requestHash,
            201,
            JsonSerializer.Serialize(response),
            now,
            TimeSpan.FromHours(24)));

        await uow.CommitAsync(ct);
        await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);

        return response;
    }

    private static string ComputeRequestHash(PlaceCheckoutOrderCommand cmd)
    {
        var canonical = JsonSerializer.Serialize(new
        {
            slug = cmd.StoreSlug.Trim().ToLowerInvariant(),
            items = cmd.Items.OrderBy(i => i.VariantId).Select(i => new { i.VariantId, i.Quantity }),
            phone = Customer.NormalizePhone(cmd.CustomerPhone),
            street = cmd.Street.Trim(),
            gov = cmd.Governorate.Trim()
        });
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)));
    }
}
