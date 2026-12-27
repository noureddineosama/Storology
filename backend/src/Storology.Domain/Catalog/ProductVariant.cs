using Storology.Domain.Common;

namespace Storology.Domain.Catalog;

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
