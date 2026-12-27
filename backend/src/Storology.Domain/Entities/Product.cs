using Storology.Domain.Common;
using Storology.Domain.Enums;
using Storology.Domain.Primitives;
using Storology.Domain.ValueObjects;

namespace Storology.Domain.Entities;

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

public sealed class ProductVariant : Entity
{
    public Guid StoreId { get; private set; }
    public Guid ProductId { get; private set; }
    public string Sku { get; private set; } = string.Empty;
    public string? Size { get; private set; }
    public string? Color { get; private set; }
    public long PricePiasters { get; private set; }
    public int StockOnHand { get; private set; }
    public int StockReserved { get; private set; }
    public int WeightGrams { get; private set; }
    public uint Version { get; private set; }

    public int AvailableStock => Math.Max(0, StockOnHand - StockReserved);

    public string DisplayLabel => (Size, Color) switch
    {
        (not null and not "", not null and not "") => $"{Size} · {Color}",
        (not null and not "", _) => Size,
        (_, not null and not "") => Color,
        _ => "قياسي"
    };

    private ProductVariant() { }

    internal static Result<ProductVariant> Create(
        Guid storeId,
        Guid productId,
        string sku,
        string? size,
        string? color,
        long pricePiasters,
        int stockOnHand,
        int weightGrams)
    {
        if (string.IsNullOrWhiteSpace(sku))
        {
            return Error.Validation("variant.sku_required", "رمز المنتج (SKU) مطلوب.");
        }

        if (pricePiasters <= 0)
        {
            return Error.Validation("variant.price_invalid", "سعر المنتج يجب أن يكون أكبر من صفر.");
        }

        if (stockOnHand < 0)
        {
            return Error.Validation("variant.stock_negative", "المخزون لا يمكن أن يكون سالبًا.");
        }

        return new ProductVariant
        {
            StoreId = storeId,
            ProductId = productId,
            Sku = sku.Trim().ToUpperInvariant(),
            Size = size?.Trim(),
            Color = color?.Trim(),
            PricePiasters = pricePiasters,
            StockOnHand = stockOnHand,
            StockReserved = 0,
            WeightGrams = Math.Max(0, weightGrams)
        };
    }

    public Result Update(string sku, string? size, string? color, long pricePiasters, int stockOnHand, int weightGrams)
    {
        if (string.IsNullOrWhiteSpace(sku))
        {
            return Result.Failure(Error.Validation("variant.sku_required", "رمز المنتج (SKU) مطلوب."));
        }

        if (pricePiasters <= 0)
        {
            return Result.Failure(Error.Validation("variant.price_invalid", "سعر المنتج يجب أن يكون أكبر من صفر."));
        }

        if (stockOnHand < StockReserved)
        {
            return Result.Failure(Error.Conflict("variant.stock_below_reserved", "لا يمكن تقليل المخزون عن الكمية المحجوزة حاليًا."));
        }

        Sku = sku.Trim().ToUpperInvariant();
        Size = size?.Trim();
        Color = color?.Trim();
        PricePiasters = pricePiasters;
        StockOnHand = stockOnHand;
        WeightGrams = Math.Max(0, weightGrams);
        return Result.Success();
    }

    public Result ReserveStock(int quantity)
    {
        if (quantity <= 0)
        {
            return Result.Failure(Error.Validation("stock.qty_invalid", "الكمية يجب أن تكون أكبر من صفر."));
        }

        if (AvailableStock < quantity)
        {
            return Result.Failure(Error.Conflict("stock.insufficient", "الكمية المطلوبة غير متوفرة في المخزون."));
        }

        StockReserved += quantity;
        return Result.Success();
    }

    public Result CommitReservedStock(int quantity)
    {
        if (quantity <= 0 || StockReserved < quantity || StockOnHand < quantity)
        {
            return Result.Failure(Error.Conflict("stock.commit_invalid", "تعذر تأكيد خصم المخزون المحجوز."));
        }

        StockReserved -= quantity;
        StockOnHand -= quantity;
        return Result.Success();
    }

    public void ReleaseReservedStock(int quantity)
    {
        if (quantity <= 0)
        {
            return;
        }

        StockReserved = Math.Max(0, StockReserved - quantity);
    }
}

public sealed class StockReservation : Entity
{
    public Guid StoreId { get; private set; }
    public Guid OrderId { get; private set; }
    public Guid VariantId { get; private set; }
    public int Quantity { get; private set; }
    public StockReservationStatus Status { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset ExpiresAtUtc { get; private set; }

    private StockReservation() { }

    public static StockReservation Create(
        Guid storeId,
        Guid orderId,
        Guid variantId,
        int quantity,
        DateTimeOffset nowUtc,
        TimeSpan ttl)
    {
        return new StockReservation
        {
            StoreId = storeId,
            OrderId = orderId,
            VariantId = variantId,
            Quantity = quantity,
            Status = StockReservationStatus.Active,
            CreatedAtUtc = nowUtc,
            ExpiresAtUtc = nowUtc.Add(ttl)
        };
    }

    public Result MarkCommitted()
    {
        if (Status != StockReservationStatus.Active)
        {
            return Result.Failure(Error.Conflict("reservation.not_active", "حجز المخزون غير نشط."));
        }

        Status = StockReservationStatus.Committed;
        return Result.Success();
    }

    public void MarkReleased()
    {
        if (Status == StockReservationStatus.Active)
        {
            Status = StockReservationStatus.Released;
        }
    }

    public void MarkExpired()
    {
        if (Status == StockReservationStatus.Active)
        {
            Status = StockReservationStatus.Expired;
        }
    }
}
