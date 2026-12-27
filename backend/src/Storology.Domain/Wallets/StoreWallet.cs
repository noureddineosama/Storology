using Storology.Domain.Common;
using Storology.Domain.ValueObjects;
using Storology.Domain.Wallets.Enums;

namespace Storology.Domain.Wallets;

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
