using Storology.Application.Features.Wallet.Dtos;
using Storology.Domain.Common;

namespace Storology.Application.Features.Wallet.Queries.GetMerchantWallet;

public sealed record GetMerchantWalletQuery(Guid StoreId);

public interface IMerchantWalletQueryService
{
    Task<MerchantWalletDto> GetWalletAsync(Guid storeId, CancellationToken ct = default);
}

public sealed class GetMerchantWalletHandler(IMerchantWalletQueryService queryService)
{
    public async Task<Result<MerchantWalletDto>> Handle(GetMerchantWalletQuery query, CancellationToken ct) =>
        await queryService.GetWalletAsync(query.StoreId, ct);
}
