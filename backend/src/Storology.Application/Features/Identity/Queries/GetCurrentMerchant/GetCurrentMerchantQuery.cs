using Storology.Application.Ports;
using Storology.Common;

namespace Storology.Application.Features.Identity.Queries.GetCurrentMerchant;

public sealed record GetCurrentMerchantQuery(Guid MerchantId);

public sealed record CurrentMerchantDto(
    Guid MerchantId,
    string Email,
    string FullName,
    bool EmailVerified,
    CurrentStoreSummaryDto? Store);

public sealed record CurrentStoreSummaryDto(
    Guid StoreId,
    string Name,
    string Slug,
    long FlatShippingFeePiasters,
    string Currency);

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
            ? Error.NotFound("merchant.not_found", "حساب التاجر غير موجود.")
            : dto;
    }
}
