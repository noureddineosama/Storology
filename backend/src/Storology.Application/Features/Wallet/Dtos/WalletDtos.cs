namespace Storology.Application.Features.Wallet.Queries.GetMerchantWallet;

public sealed record WalletEntryDto(
    Guid EntryId,
    Guid? OrderId,
    string EntryType,
    long AmountPiasters,
    long BalanceAfterPiasters,
    string DescriptionAr,
    DateTimeOffset CreatedAtUtc);

public sealed record MerchantWalletDto(
    long CurrentBalancePiasters,
    long TotalCommissionsPiasters,
    decimal CommissionRatePercent,
    string Currency,
    IReadOnlyList<WalletEntryDto> Entries);
