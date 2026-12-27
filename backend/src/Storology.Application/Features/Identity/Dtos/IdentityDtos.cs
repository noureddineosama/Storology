namespace Storology.Application.Features.Identity.Queries.GetCurrentMerchant;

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
