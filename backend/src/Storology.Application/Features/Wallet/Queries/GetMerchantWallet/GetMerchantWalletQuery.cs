using Storology.Application.Common.Models;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Domain.Common;

namespace Storology.Application.Features.Wallet.Queries.GetMerchantWallet;

public sealed record GetMerchantWalletQuery(Guid StoreId, int Page = 1, int PageSize = 20);

public interface IMerchantWalletQueryService
{
    Task<MerchantWalletDto> GetWalletAsync(Guid storeId, PaginationParams pagination, CancellationToken ct = default);
}

public sealed class GetMerchantWalletHandler(IMerchantWalletQueryService queryService)
{
    public async Task<Result<MerchantWalletDto>> Handle(GetMerchantWalletQuery query, CancellationToken ct) =>
        await queryService.GetWalletAsync(query.StoreId, new PaginationParams(query.Page, query.PageSize), ct);
}
