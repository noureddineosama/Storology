using Storology.Common;

namespace Storology.Application.Features.Wallet.Queries.GetMerchantWallet;

public sealed record GetMerchantWalletQuery(Guid StoreId);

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

public interface IMerchantWalletQueryService
{
    Task<MerchantWalletDto> GetWalletAsync(Guid storeId, CancellationToken ct = default);
}

public sealed class GetMerchantWalletHandler(IMerchantWalletQueryService queryService)
{
    public async Task<Result<MerchantWalletDto>> Handle(GetMerchantWalletQuery query, CancellationToken ct) =>
        await queryService.GetWalletAsync(query.StoreId, ct);
}
