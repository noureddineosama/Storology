namespace Storology.Application.Features.Stores.Dtos;

public sealed record StoreDto(
    Guid StoreId,
    string Name,
    string Slug,
    string Category,
    string? Tagline,
    string? Description,
    string? LogoUrl,
    string? CoverUrl,
    string OwnerName,
    string ContactEmail,
    string ContactPhone,
    string? WhatsApp,
    string Governorate,
    string? PickupAddress,
    long FlatShippingFeePiasters,
    string Currency,
    string DeliveryEta,
    string? ReturnPolicy,
    string? PrivacyPolicy);

public sealed record CheckStoreSlugResult(bool Available, string NormalizedSlug, string? Reason, string SuggestedSlug);
