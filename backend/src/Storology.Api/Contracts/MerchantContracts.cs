using Storology.Application.Features.Catalog.Dtos;

namespace Storology.Api.Contracts;

public sealed record UpsertStoreRequest(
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
    string DeliveryEta,
    string? ReturnPolicy,
    string? PrivacyPolicy);

public sealed record CreateProductRequest(
    string Name,
    string? Slug,
    string Category,
    string? Description,
    string? PrimaryImageUrl,
    IReadOnlyList<string>? GalleryUrls,
    bool IsPublished,
    bool IsFeatured,
    IReadOnlyList<ProductVariantInput> Variants);

public sealed record UpdatePaymentSettingsRequest(
    bool PaymobCardEnabled,
    string? PublicKey,
    string? SecretKey,
    string? HmacSecret,
    string? CardIntegrationId,
    bool UseFakeGateway);
