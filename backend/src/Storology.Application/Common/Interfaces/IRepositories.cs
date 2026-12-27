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

namespace Storology.Application.Common.Interfaces;

public interface IMerchantRepository
{
    Task<Merchant?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<Merchant?> GetByEmailAsync(string normalizedEmail, CancellationToken ct = default);
    void Add(Merchant merchant);
}

public interface IStoreRepository
{
    Task<Store?> GetByIdAsync(Guid storeId, CancellationToken ct = default);
    Task<Store?> GetByMerchantIdAsync(Guid merchantId, CancellationToken ct = default);
    Task<Store?> GetBySlugAsync(string slug, CancellationToken ct = default);
    Task<bool> SlugExistsAsync(string slug, Guid? excludeStoreId, CancellationToken ct = default);
    void Add(Store store);
}

public interface IStorePaymentSettingsRepository
{
    Task<StorePaymentSettings?> GetByStoreIdAsync(Guid storeId, CancellationToken ct = default);
    void Add(StorePaymentSettings settings);
}

public interface IProductRepository
{
    Task<Product?> GetByIdWithVariantsAsync(Guid storeId, Guid productId, CancellationToken ct = default);
    Task<IReadOnlyList<ProductVariant>> GetVariantsByIdsAsync(Guid storeId, IReadOnlyCollection<Guid> variantIds, CancellationToken ct = default);
    Task<bool> SkuExistsAsync(Guid storeId, string sku, Guid? excludeVariantId, CancellationToken ct = default);
    void Add(Product product);
}

public interface IStockReservationRepository
{
    Task<bool> TryReserveVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default);
    Task CommitVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default);
    Task ReleaseVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default);
    Task<IReadOnlyList<StockReservation>> GetByOrderIdAsync(Guid storeId, Guid orderId, CancellationToken ct = default);
    Task<IReadOnlyList<StockReservation>> GetExpiredActiveAsync(DateTimeOffset nowUtc, int batchSize, CancellationToken ct = default);
    void Add(StockReservation reservation);
}

public interface ICustomerRepository
{
    Task<Customer?> FindByPhoneAsync(Guid storeId, string normalizedPhone, CancellationToken ct = default);
    void Add(Customer customer);
}

public interface IOrderRepository
{
    Task<Order?> GetByIdWithItemsAsync(Guid storeId, Guid orderId, CancellationToken ct = default);
    Task<Order?> GetByIdGlobalWithItemsAsync(Guid orderId, CancellationToken ct = default);
    Task<string> GenerateNextOrderNumberAsync(Guid storeId, CancellationToken ct = default);
    void Add(Order order);
}

public interface IPaymentAttemptRepository
{
    Task<PaymentAttempt?> GetByIdAsync(Guid attemptId, CancellationToken ct = default);
    Task<IReadOnlyList<PaymentAttempt>> GetStalePendingAsync(DateTimeOffset olderThanUtc, int batchSize, CancellationToken ct = default);
    void Add(PaymentAttempt attempt);
}

public interface IPaymentCallbackRepository
{
    Task<bool> TryClaimVerifiedCallbackAsync(PaymentCallback callback, CancellationToken ct = default);
}

public interface IShipmentRepository
{
    Task<Shipment?> GetByOrderIdAsync(Guid storeId, Guid orderId, CancellationToken ct = default);
    Task<Shipment?> GetByIdWithEventsAsync(Guid storeId, Guid shipmentId, CancellationToken ct = default);
    Task<IReadOnlyList<Shipment>> ListByStoreAsync(Guid storeId, CancellationToken ct = default);
    Task<string> GenerateNextTrackingNumberAsync(DateOnly utcDate, CancellationToken ct = default);
    void Add(Shipment shipment);
}

public interface IStoreWalletRepository
{
    Task<StoreWallet?> GetForUpdateAsync(Guid storeId, CancellationToken ct = default);
    Task<bool> CommissionEntryExistsAsync(Guid orderId, CancellationToken ct = default);
    void AddWallet(StoreWallet wallet);
    void AddEntry(WalletEntry entry);
}

public interface IIdempotencyRepository
{
    Task<IdempotencyRecord?> GetAsync(Guid storeId, string scope, string key, CancellationToken ct = default);
    void Add(IdempotencyRecord record);
}
