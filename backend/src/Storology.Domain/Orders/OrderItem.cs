using Storology.Domain.Common;

namespace Storology.Domain.Orders;

public sealed class OrderItem : Entity
{
    public Guid StoreId { get; private set; }
    public Guid OrderId { get; private set; }
    public Guid ProductId { get; private set; }
    public Guid VariantId { get; private set; }
    public string ProductNameSnapshot { get; private set; } = string.Empty;
    public string VariantLabelSnapshot { get; private set; } = string.Empty;
    public string SkuSnapshot { get; private set; } = string.Empty;
    public long UnitPricePiasters { get; private set; }
    public int Quantity { get; private set; }
    public long LineTotalPiasters { get; private set; }
    public int UnitWeightGrams { get; private set; }

    private OrderItem() { }

    public static Result<OrderItem> Create(
        Guid storeId,
        Guid productId,
        Guid variantId,
        string productNameSnapshot,
        string variantLabelSnapshot,
        string skuSnapshot,
        long unitPricePiasters,
        int quantity,
        int unitWeightGrams)
    {
        if (quantity <= 0)
        {
            return Error.Validation("order_item.qty_invalid", "الكمية يجب أن تكون أكبر من صفر.");
        }

        if (unitPricePiasters <= 0)
        {
            return Error.Validation("order_item.price_invalid", "سعر الوحدة غير صالح.");
        }

        return new OrderItem
        {
            StoreId = storeId,
            ProductId = productId,
            VariantId = variantId,
            ProductNameSnapshot = productNameSnapshot,
            VariantLabelSnapshot = variantLabelSnapshot,
            SkuSnapshot = skuSnapshot,
            UnitPricePiasters = unitPricePiasters,
            Quantity = quantity,
            LineTotalPiasters = checked(unitPricePiasters * quantity),
            UnitWeightGrams = Math.Max(0, unitWeightGrams)
        };
    }

    internal void AttachToOrder(Guid orderId) => OrderId = orderId;
}
