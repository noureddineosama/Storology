namespace Storology.Application.Features.Catalog.Commands.CreateProduct;

public sealed record ProductVariantInput(
    Guid? VariantId,
    string Sku,
    string? Size,
    string? Color,
    long PricePiasters,
    int StockOnHand,
    int WeightGrams);

public sealed record ProductVariantDto(
    Guid VariantId,
    string Sku,
    string? Size,
    string? Color,
    string DisplayLabel,
    long PricePiasters,
    int StockOnHand,
    int StockReserved,
    int AvailableStock,
    int WeightGrams);

public sealed record ProductDetailDto(
    Guid ProductId,
    Guid StoreId,
    string Name,
    string Slug,
    string Category,
    string? Description,
    string? PrimaryImageUrl,
    IReadOnlyList<string> GalleryUrls,
    bool IsPublished,
    bool IsFeatured,
    IReadOnlyList<ProductVariantDto> Variants);
