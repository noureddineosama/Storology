using Storology.Domain.Common;
using Storology.Domain.Wallets.Enums;

namespace Storology.Domain.Wallets;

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
