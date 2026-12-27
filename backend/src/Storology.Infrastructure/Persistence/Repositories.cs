using Microsoft.EntityFrameworkCore;
using Npgsql;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Entities;
using Storology.Domain.Enums;

namespace Storology.Infrastructure.Persistence;

public sealed class MerchantRepository(StorologyDbContext db) : IMerchantRepository
{
    public Task<Merchant?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Merchants.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Merchant?> GetByEmailAsync(string normalizedEmail, CancellationToken ct = default) =>
        db.Merchants.FirstOrDefaultAsync(x => x.Email == normalizedEmail, ct);

    public void Add(Merchant merchant) => db.Merchants.Add(merchant);
}

public sealed class StoreRepository(StorologyDbContext db) : IStoreRepository
{
    public Task<Store?> GetByIdAsync(Guid storeId, CancellationToken ct = default) =>
        db.Stores.FirstOrDefaultAsync(x => x.Id == storeId, ct);

    public Task<Store?> GetByMerchantIdAsync(Guid merchantId, CancellationToken ct = default) =>
        db.Stores.FirstOrDefaultAsync(x => x.MerchantId == merchantId, ct);

    public Task<Store?> GetBySlugAsync(string slug, CancellationToken ct = default) =>
        db.Stores.FirstOrDefaultAsync(x => x.Slug == slug, ct);

    public Task<bool> SlugExistsAsync(string slug, Guid? excludeStoreId, CancellationToken ct = default) =>
        db.Stores.AnyAsync(x => x.Slug == slug && (!excludeStoreId.HasValue || x.Id != excludeStoreId.Value), ct);

    public void Add(Store store) => db.Stores.Add(store);
}

public sealed class StorePaymentSettingsRepository(StorologyDbContext db) : IStorePaymentSettingsRepository
{
    public Task<StorePaymentSettings?> GetByStoreIdAsync(Guid storeId, CancellationToken ct = default) =>
        db.StorePaymentSettings.FirstOrDefaultAsync(x => x.StoreId == storeId, ct);

    public void Add(StorePaymentSettings settings) => db.StorePaymentSettings.Add(settings);
}

public sealed class ProductRepository(StorologyDbContext db) : IProductRepository
{
    public Task<Product?> GetByIdWithVariantsAsync(Guid storeId, Guid productId, CancellationToken ct = default) =>
        db.Products
            .Include(x => x.Variants)
            .FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == productId && !x.IsDeleted, ct);

    public async Task<IReadOnlyList<ProductVariant>> GetVariantsByIdsAsync(
        Guid storeId,
        IReadOnlyCollection<Guid> variantIds,
        CancellationToken ct = default)
    {
        return await db.ProductVariants
            .Where(x => x.StoreId == storeId && variantIds.Contains(x.Id))
            .ToListAsync(ct);
    }

    public Task<bool> SkuExistsAsync(Guid storeId, string sku, Guid? excludeVariantId, CancellationToken ct = default) =>
        db.ProductVariants.AnyAsync(
            x => x.StoreId == storeId && x.Sku == sku && (!excludeVariantId.HasValue || x.Id != excludeVariantId.Value),
            ct);

    public void Add(Product product) => db.Products.Add(product);
}

public sealed class StockReservationRepository(StorologyDbContext db) : IStockReservationRepository
{
    public async Task<bool> TryReserveVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default)
    {
        var affected = await db.Database.ExecuteSqlAsync(
            $"""
             UPDATE product_variants
             SET "StockReserved" = "StockReserved" + {quantity}
             WHERE "Id" = {variantId}
               AND "StoreId" = {storeId}
               AND ("StockOnHand" - "StockReserved") >= {quantity}
             """,
            ct);

        return affected == 1;
    }

    public Task CommitVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default)
    {
        return db.Database.ExecuteSqlAsync(
            $"""
             UPDATE product_variants
             SET "StockOnHand" = "StockOnHand" - {quantity},
                 "StockReserved" = GREATEST(0, "StockReserved" - {quantity})
             WHERE "Id" = {variantId}
               AND "StoreId" = {storeId}
               AND "StockOnHand" >= {quantity}
             """,
            ct);
    }

    public Task ReleaseVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default)
    {
        return db.Database.ExecuteSqlAsync(
            $"""
             UPDATE product_variants
             SET "StockReserved" = GREATEST(0, "StockReserved" - {quantity})
             WHERE "Id" = {variantId}
               AND "StoreId" = {storeId}
             """,
            ct);
    }

    public async Task<IReadOnlyList<StockReservation>> GetByOrderIdAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        await db.StockReservations.Where(x => x.StoreId == storeId && x.OrderId == orderId).ToListAsync(ct);

    public async Task<IReadOnlyList<StockReservation>> GetExpiredActiveAsync(DateTimeOffset nowUtc, int batchSize, CancellationToken ct = default) =>
        await db.StockReservations
            .Where(x => x.Status == StockReservationStatus.Active && x.ExpiresAtUtc <= nowUtc)
            .OrderBy(x => x.ExpiresAtUtc)
            .Take(batchSize)
            .ToListAsync(ct);

    public void Add(StockReservation reservation) => db.StockReservations.Add(reservation);
}

public sealed class CustomerRepository(StorologyDbContext db) : ICustomerRepository
{
    public Task<Customer?> FindByPhoneAsync(Guid storeId, string normalizedPhone, CancellationToken ct = default) =>
        db.Customers.FirstOrDefaultAsync(x => x.StoreId == storeId && x.Phone == normalizedPhone, ct);

    public void Add(Customer customer) => db.Customers.Add(customer);
}

public sealed class OrderRepository(StorologyDbContext db) : IOrderRepository
{
    public Task<Order?> GetByIdWithItemsAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        db.Orders.Include(x => x.Items).FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == orderId, ct);

    public Task<Order?> GetByIdGlobalWithItemsAsync(Guid orderId, CancellationToken ct = default) =>
        db.Orders.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == orderId, ct);

    public async Task<string> GenerateNextOrderNumberAsync(Guid storeId, CancellationToken ct = default)
    {
        var count = await db.Orders.CountAsync(x => x.StoreId == storeId, ct);
        return $"ST-{1001 + count}";
    }

    public void Add(Order order) => db.Orders.Add(order);
}

public sealed class PaymentAttemptRepository(StorologyDbContext db) : IPaymentAttemptRepository
{
    public Task<PaymentAttempt?> GetByIdAsync(Guid attemptId, CancellationToken ct = default) =>
        db.PaymentAttempts.FirstOrDefaultAsync(x => x.Id == attemptId, ct);

    public async Task<IReadOnlyList<PaymentAttempt>> GetStalePendingAsync(DateTimeOffset olderThanUtc, int batchSize, CancellationToken ct = default) =>
        await db.PaymentAttempts
            .Where(x => x.Status == PaymentAttemptStatus.Pending && x.CreatedAtUtc <= olderThanUtc)
            .OrderBy(x => x.CreatedAtUtc)
            .Take(batchSize)
            .ToListAsync(ct);

    public void Add(PaymentAttempt attempt) => db.PaymentAttempts.Add(attempt);
}

public sealed class PaymentCallbackRepository(StorologyDbContext db) : IPaymentCallbackRepository
{
    public async Task<bool> TryClaimVerifiedCallbackAsync(PaymentCallback callback, CancellationToken ct = default)
    {
        var affected = await db.Database.ExecuteSqlAsync(
            $"""
             INSERT INTO payment_callbacks
               ("Id", "StoreId", "PaymentAttemptId", "Provider", "ExternalTransactionId", "IsPending", "IsSuccess", "PayloadSha256", "HmacValid", "Processed", "RawPayloadJson", "ReceivedAtUtc")
             VALUES
               ({callback.Id}, {callback.StoreId}, {callback.PaymentAttemptId}, {callback.Provider}, {callback.ExternalTransactionId}, {callback.IsPending}, {callback.IsSuccess}, {callback.PayloadSha256}, {callback.HmacValid}, {callback.Processed}, {callback.RawPayloadJson}, {callback.ReceivedAtUtc})
             ON CONFLICT ("Provider", "ExternalTransactionId", "IsPending", "IsSuccess") DO NOTHING
             """,
            ct);

        return affected == 1;
    }
}

public sealed class ShipmentRepository(StorologyDbContext db) : IShipmentRepository
{
    public Task<Shipment?> GetByOrderIdAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        db.Shipments.Include(x => x.Events).FirstOrDefaultAsync(x => x.StoreId == storeId && x.OrderId == orderId, ct);

    public Task<Shipment?> GetByIdWithEventsAsync(Guid storeId, Guid shipmentId, CancellationToken ct = default) =>
        db.Shipments.Include(x => x.Events).FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == shipmentId, ct);

    public async Task<IReadOnlyList<Shipment>> ListByStoreAsync(Guid storeId, CancellationToken ct = default) =>
        await db.Shipments
            .Include(x => x.Events)
            .Where(x => x.StoreId == storeId)
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToListAsync(ct);

    public async Task<string> GenerateNextTrackingNumberAsync(DateOnly utcDate, CancellationToken ct = default)
    {
        var prefix = $"MSH-{utcDate:yyyyMMdd}-";
        var count = await db.Shipments.CountAsync(x => x.TrackingNumber.StartsWith(prefix), ct);
        return $"{prefix}{count + 1:D4}";
    }

    public void Add(Shipment shipment) => db.Shipments.Add(shipment);
}

public sealed class StoreWalletRepository(StorologyDbContext db) : IStoreWalletRepository
{
    public Task<StoreWallet?> GetForUpdateAsync(Guid storeId, CancellationToken ct = default)
    {
        return db.StoreWallets
            .FromSql($"SELECT * FROM store_wallets WHERE \"StoreId\" = {storeId} FOR UPDATE")
            .FirstOrDefaultAsync(ct);
    }

    public Task<bool> CommissionEntryExistsAsync(Guid orderId, CancellationToken ct = default) =>
        db.WalletEntries.AnyAsync(x => x.OrderId == orderId && x.EntryType == WalletEntryType.OrderCommission, ct);

    public void AddWallet(StoreWallet wallet) => db.StoreWallets.Add(wallet);

    public void AddEntry(WalletEntry entry) => db.WalletEntries.Add(entry);
}

public sealed class IdempotencyRepository(StorologyDbContext db) : IIdempotencyRepository
{
    public Task<IdempotencyRecord?> GetAsync(Guid storeId, string scope, string key, CancellationToken ct = default) =>
        db.IdempotencyRecords.FirstOrDefaultAsync(
            x => x.StoreId == storeId && x.Scope == scope && x.Key == key,
            ct);

    public void Add(IdempotencyRecord record) => db.IdempotencyRecords.Add(record);
}
