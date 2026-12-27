using Storology.Domain.Common;
using Storology.Domain.ValueObjects;

namespace Storology.Domain.Catalog;

public sealed class Product : AggregateRoot
{
    private readonly List<ProductVariant> _variants = [];

    public Guid StoreId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string Category { get; private set; } = "عام";
    public string? Description { get; private set; }
    public string? PrimaryImageUrl { get; private set; }
    public List<string> GalleryUrls { get; private set; } = [];
    public bool IsPublished { get; private set; }
    public bool IsFeatured { get; private set; }
    public bool IsDeleted { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint Version { get; private set; }

    public IReadOnlyCollection<ProductVariant> Variants => _variants.AsReadOnly();

    private Product() { }

    public static Result<Product> Create(
        Guid storeId,
        string name,
        string? rawSlug,
        string category,
        string? description,
        string? primaryImageUrl,
        IReadOnlyList<string>? galleryUrls,
        bool isPublished,
        bool isFeatured,
        DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Error.Validation("product.name_required", "اسم المنتج مطلوب.");
        }

        var slugCandidate = string.IsNullOrWhiteSpace(rawSlug) ? StoreSlug.SuggestFromName(name) : rawSlug.Trim().ToLowerInvariant();
        var slugResult = StoreSlug.Create(slugCandidate);
        var finalSlug = slugResult.IsSuccess ? slugResult.Value.Value : $"p-{Guid.NewGuid().ToString("N")[..8]}";

        return new Product
        {
            StoreId = storeId,
            Name = name.Trim(),
            Slug = finalSlug,
            Category = string.IsNullOrWhiteSpace(category) ? "عام" : category.Trim(),
            Description = description?.Trim(),
            PrimaryImageUrl = primaryImageUrl?.Trim(),
            GalleryUrls = galleryUrls?.Where(u => !string.IsNullOrWhiteSpace(u)).Select(u => u.Trim()).ToList() ?? [],
            IsPublished = isPublished,
            IsFeatured = isFeatured,
            IsDeleted = false,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc
        };
    }

    public Result<ProductVariant> AddVariant(
        string sku,
        string? size,
        string? color,
        long pricePiasters,
        int stockOnHand,
        int weightGrams)
    {
        var variantResult = ProductVariant.Create(StoreId, Id, sku, size, color, pricePiasters, stockOnHand, weightGrams);
        if (variantResult.IsFailure)
        {
            return variantResult.Error;
        }

        _variants.Add(variantResult.Value);
        return variantResult.Value;
    }

    public Result UpdateDetails(
        string name,
        string category,
        string? description,
        string? primaryImageUrl,
        IReadOnlyList<string>? galleryUrls,
        bool isPublished,
        bool isFeatured,
        DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Result.Failure(Error.Validation("product.name_required", "اسم المنتج مطلوب."));
        }

        Name = name.Trim();
        Category = string.IsNullOrWhiteSpace(category) ? Category : category.Trim();
        Description = description?.Trim();
        PrimaryImageUrl = primaryImageUrl?.Trim();
        if (galleryUrls is not null)
        {
            GalleryUrls = galleryUrls.Where(u => !string.IsNullOrWhiteSpace(u)).Select(u => u.Trim()).ToList();
        }

        IsPublished = isPublished;
        IsFeatured = isFeatured;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void SoftDelete(DateTimeOffset nowUtc)
    {
        IsDeleted = true;
        IsPublished = false;
        UpdatedAtUtc = nowUtc;
    }
}
