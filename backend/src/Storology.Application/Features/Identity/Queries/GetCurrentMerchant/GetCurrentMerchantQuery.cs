using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Application.Features.Identity.Queries.GetCurrentMerchant;

public sealed record GetCurrentMerchantQuery(Guid MerchantId);

public interface IMerchantIdentityQueryService
{
    Task<CurrentMerchantDto?> GetCurrentMerchantAsync(Guid merchantId, CancellationToken ct = default);
}

public sealed class GetCurrentMerchantHandler(IMerchantIdentityQueryService queryService)
{
    public async Task<Result<CurrentMerchantDto>> Handle(GetCurrentMerchantQuery query, CancellationToken ct)
    {
        var dto = await queryService.GetCurrentMerchantAsync(query.MerchantId, ct);
        return dto is null
            ? Error.NotFound("merchant.not_found", "ط­ط³ط§ط¨ ط§ظ„طھط§ط¬ط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯.")
            : dto;
    }
}
