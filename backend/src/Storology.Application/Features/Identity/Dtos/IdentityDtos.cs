namespace Storology.Application.Features.Identity.Dtos;

public sealed record RegisterMerchantResult(
    Guid MerchantId,
    string Email,
    bool RequiresEmailVerification,
    string? VerificationCode = null);

public sealed record ResendVerificationCodeResult(string? VerificationCode = null);

public sealed record VerifyMerchantEmailResult(Guid MerchantId, string Email, string FullName, Guid? StoreId);

public sealed record LoginMerchantResult(
    Guid MerchantId,
    string Email,
    string FullName,
    bool EmailVerified,
    Guid? StoreId,
    string? StoreSlug,
    IReadOnlyList<string>? Roles = null);

public sealed record CurrentMerchantDto(
    Guid MerchantId,
    string Email,
    string FullName,
    bool EmailVerified,
    CurrentStoreSummaryDto? Store,
    IReadOnlyList<string>? Roles = null);

public sealed record CurrentStoreSummaryDto(
    Guid StoreId,
    string Name,
    string Slug,
    long FlatShippingFeePiasters,
    string Currency);
