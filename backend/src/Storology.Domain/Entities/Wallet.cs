using Storology.Domain.Enums;
using Storology.Domain.Primitives;
using Storology.Domain.ValueObjects;

namespace Storology.Domain.Entities;

/// <summary>
/// Per-store wallet state row. Locked via SELECT ... FOR UPDATE (or xmin concurrency)
/// inside transactions so simultaneous orders compute strictly sequential BalanceAfterPiasters.
/// </summary>
public sealed class StoreWallet : AggregateRoot
{
    public const decimal StandardCommissionRate = 0.01m;

    public Guid StoreId { get; private set; }
    public long BalancePiasters { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint Version { get; private set; }

    private StoreWallet() { }

    public static (StoreWallet Wallet, WalletEntry SeedEntry) CreateWithSeedBalance(
        Guid storeId,
        long seedBalancePiasters,
        DateTimeOffset nowUtc)
    {
        var wallet = new StoreWallet
        {
            Id = storeId,
            StoreId = storeId,
            BalancePiasters = seedBalancePiasters,
            UpdatedAtUtc = nowUtc
        };

        var entry = WalletEntry.Create(
            storeId,
            orderId: null,
            WalletEntryType.SeedCredit,
            seedBalancePiasters,
            seedBalancePiasters,
            "رصيد تجريبي مبدئي للمحفظة",
            nowUtc);

        return (wallet, entry);
    }

    public WalletEntry DebitOrderCommission(Guid orderId, string orderNumber, long orderTotalPiasters, DateTimeOffset nowUtc)
    {
        var commissionPiasters = Money.FromNonNegativePiasters(orderTotalPiasters).Value
            .CalculatePercentage(StandardCommissionRate)
            .AmountPiasters;

        var signedDelta = -commissionPiasters;
        BalancePiasters = checked(BalancePiasters + signedDelta);
        UpdatedAtUtc = nowUtc;

        return WalletEntry.Create(
            StoreId,
            orderId,
            WalletEntryType.OrderCommission,
            signedDelta,
            BalancePiasters,
            $"عمولة 1% على الطلب {orderNumber}",
            nowUtc);
    }
}

public sealed class WalletEntry : Entity
{
    public Guid StoreId { get; private set; }
    public Guid? OrderId { get; private set; }
    public WalletEntryType EntryType { get; private set; }
    public long AmountPiasters { get; private set; }
    public long BalanceAfterPiasters { get; private set; }
    public string DescriptionAr { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    private WalletEntry() { }

    internal static WalletEntry Create(
        Guid storeId,
        Guid? orderId,
        WalletEntryType entryType,
        long amountPiasters,
        long balanceAfterPiasters,
        string descriptionAr,
        DateTimeOffset nowUtc)
    {
        return new WalletEntry
        {
            StoreId = storeId,
            OrderId = orderId,
            EntryType = entryType,
            AmountPiasters = amountPiasters,
            BalanceAfterPiasters = balanceAfterPiasters,
            DescriptionAr = descriptionAr,
            CreatedAtUtc = nowUtc
        };
    }
}

public sealed class IdempotencyRecord : Entity
{
    public Guid StoreId { get; private set; }
    public string Scope { get; private set; } = string.Empty;
    public string Key { get; private set; } = string.Empty;
    public string RequestHash { get; private set; } = string.Empty;
    public int StatusCode { get; private set; }
    public string ResponseBodyJson { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset ExpiresAtUtc { get; private set; }

    private IdempotencyRecord() { }

    public static IdempotencyRecord Create(
        Guid storeId,
        string scope,
        string key,
        string requestHash,
        int statusCode,
        string responseBodyJson,
        DateTimeOffset nowUtc,
        TimeSpan ttl)
    {
        return new IdempotencyRecord
        {
            StoreId = storeId,
            Scope = scope,
            Key = key,
            RequestHash = requestHash,
            StatusCode = statusCode,
            ResponseBodyJson = responseBodyJson,
            CreatedAtUtc = nowUtc,
            ExpiresAtUtc = nowUtc.Add(ttl)
        };
    }
}
