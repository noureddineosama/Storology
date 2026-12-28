using Storology.Application.Common.Models;

namespace Storology.Application.Features.Wallet.Dtos;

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
    IReadOnlyList<WalletEntryDto> Entries,
    PaginationMeta Pagination);
