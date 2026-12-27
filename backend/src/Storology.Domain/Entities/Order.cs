using Storology.Domain.Common;
using Storology.Domain.Enums;
using Storology.Domain.Events;
using Storology.Domain.Primitives;
using Storology.Domain.ValueObjects;

namespace Storology.Domain.Entities;

public sealed class Customer : Entity
{
    public Guid StoreId { get; private set; }
    public string FullName { get; private set; } = string.Empty;
    public string Phone { get; private set; } = string.Empty;
    public string? AltPhone { get; private set; }
    public string? Email { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    private Customer() { }

    public static Customer Create(
        Guid storeId,
        string fullName,
        string phone,
        string? altPhone,
        string? email,
        DateTimeOffset nowUtc)
    {
        return new Customer
        {
            StoreId = storeId,
            FullName = fullName.Trim(),
            Phone = NormalizePhone(phone),
            AltPhone = string.IsNullOrWhiteSpace(altPhone) ? null : NormalizePhone(altPhone),
            Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant(),
            CreatedAtUtc = nowUtc
        };
    }

    public static string NormalizePhone(string phone) =>
        new(phone.Where(char.IsDigit).ToArray());
}

public enum PaymentApplicationOutcome
{
    ConfirmedNormal = 0,
    ReactivatedFromCancelled = 1,
    NeedsRefundOutOfStock = 2,
    NeedsRefundDuplicatePayment = 3
}

public sealed class Order : AggregateRoot
{
    private readonly List<OrderItem> _items = [];

    public Guid StoreId { get; private set; }
    public string OrderNumber { get; private set; } = string.Empty;
    public Guid CustomerId { get; private set; }
    public OrderStatus Status { get; private set; }
    public PaymentStatus PaymentStatus { get; private set; }
    public bool NeedsRefund { get; private set; }
    public string? NeedsRefundReason { get; private set; }
    public Guid? PrimaryPaymentAttemptId { get; private set; }
    public long SubtotalPiasters { get; private set; }
    public long ShippingFeePiasters { get; private set; }
    public long TotalPiasters { get; private set; }
    public string Currency { get; private set; } = Money.DefaultCurrency;
    public ShippingAddress ShippingAddress { get; private set; } = null!;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public DateTimeOffset? PaidAtUtc { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    public uint Version { get; private set; }

    public IReadOnlyCollection<OrderItem> Items => _items.AsReadOnly();

    private Order() { }

    public static Result<Order> Create(
        Guid storeId,
        string orderNumber,
        Guid customerId,
        IReadOnlyList<OrderItem> items,
        long shippingFeePiasters,
        ShippingAddress shippingAddress,
        DateTimeOffset nowUtc)
    {
        if (items.Count == 0)
        {
            return Error.Validation("order.empty_items", "يجب أن يحتوي الطلب على منتج واحد على الأقل.");
        }

        if (shippingFeePiasters < 0)
        {
            return Error.Validation("order.shipping_negative", "تكلفة الشحن غير صالحة.");
        }

        var subtotal = items.Sum(i => i.LineTotalPiasters);
        var total = checked(subtotal + shippingFeePiasters);

        var order = new Order
        {
            StoreId = storeId,
            OrderNumber = orderNumber,
            CustomerId = customerId,
            Status = OrderStatus.PendingPayment,
            PaymentStatus = PaymentStatus.Pending,
            NeedsRefund = false,
            SubtotalPiasters = subtotal,
            ShippingFeePiasters = shippingFeePiasters,
            TotalPiasters = total,
            Currency = Money.DefaultCurrency,
            ShippingAddress = shippingAddress,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc
        };

        foreach (var item in items)
        {
            item.AttachToOrder(order.Id);
            order._items.Add(item);
        }

        order.Raise(new OrderPlacedEvent(storeId, order.Id, order.OrderNumber, order.TotalPiasters, nowUtc));
        return order;
    }

    public Result BeginPaymentRetry(DateTimeOffset nowUtc)
    {
        if (PaymentStatus == PaymentStatus.Paid)
        {
            return Result.Failure(Error.Conflict("order.already_paid", "تم دفع هذا الطلب بالفعل."));
        }

        if (Status != OrderStatus.PendingPayment)
        {
            return Result.Failure(Error.Conflict("order.not_payable", "لا يمكن إعادة الدفع لهذا الطلب في حالته الحالية."));
        }

        if (PaymentStatus == PaymentStatus.Failed)
        {
            PaymentStatus = PaymentStatus.Pending;
            UpdatedAtUtc = nowUtc;
        }

        return Result.Success();
    }

    /// <summary>
    /// Applies a cryptographically verified payment to the order, handling normal confirmation,
    /// late payment after cancellation (re-reserved vs needs_refund), and duplicate payment on an already-paid order.
    /// </summary>
    public PaymentApplicationOutcome ApplyVerifiedPayment(
        Guid paymentAttemptId,
        bool stockSecured,
        DateTimeOffset nowUtc)
    {
        // Case 1: Order is already paid -> record duplicate payment & flag NeedsRefund (never crash!)
        if (PaymentStatus == PaymentStatus.Paid)
        {
            if (PrimaryPaymentAttemptId != paymentAttemptId)
            {
                NeedsRefund = true;
                NeedsRefundReason = "تم استلام دفعة ثانية مؤكدة لطلب مدفوع مسبقًا (يتطلب استردادًا).";
                UpdatedAtUtc = nowUtc;
            }

            return PaymentApplicationOutcome.NeedsRefundDuplicatePayment;
        }

        // Case 2: Order was Cancelled (e.g. reservation expired) before late payment arrived
        if (Status == OrderStatus.Cancelled)
        {
            PaymentStatus = PaymentStatus.Paid;
            PrimaryPaymentAttemptId = paymentAttemptId;
            PaidAtUtc = nowUtc;
            UpdatedAtUtc = nowUtc;

            if (stockSecured)
            {
                Status = OrderStatus.Confirmed;
                Raise(new OrderConfirmedEvent(StoreId, Id, OrderNumber, TotalPiasters, nowUtc));
                return PaymentApplicationOutcome.ReactivatedFromCancelled;
            }

            NeedsRefund = true;
            NeedsRefundReason = "وصل تأكيد الدفع بعد انتهاء حجز المخزون ونفاد الكمية (يتطلب استردادًا).";
            return PaymentApplicationOutcome.NeedsRefundOutOfStock;
        }

        // Case 3: Normal PendingPayment (including late arrival for a previously Failed attempt)
        PaymentStatus = PaymentStatus.Paid;
        PrimaryPaymentAttemptId = paymentAttemptId;
        PaidAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;

        if (!stockSecured)
        {
            NeedsRefund = true;
            NeedsRefundReason = "تعذر تأكيد المخزون عند وصول الدفع (يتطلب استردادًا).";
            return PaymentApplicationOutcome.NeedsRefundOutOfStock;
        }

        Status = OrderStatus.Confirmed;
        Raise(new OrderConfirmedEvent(StoreId, Id, OrderNumber, TotalPiasters, nowUtc));
        return PaymentApplicationOutcome.ConfirmedNormal;
    }

    public Result MarkPaymentFailed(DateTimeOffset nowUtc)
    {
        // Paid never goes back in Cycle 1
        if (PaymentStatus == PaymentStatus.Paid)
        {
            return Result.Success();
        }

        if (Status != OrderStatus.PendingPayment)
        {
            return Result.Success();
        }

        PaymentStatus = PaymentStatus.Failed;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result CancelExpired(DateTimeOffset nowUtc)
    {
        if (Status != OrderStatus.PendingPayment || PaymentStatus == PaymentStatus.Paid)
        {
            return Result.Failure(Error.Conflict("order.cannot_cancel", "لا يمكن إلغاء الطلب في حالته الحالية."));
        }

        Status = OrderStatus.Cancelled;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result StartProcessing(DateTimeOffset nowUtc)
    {
        if (Status != OrderStatus.Confirmed)
        {
            return Result.Failure(Error.Conflict("order.invalid_transition", $"لا يمكن نقل الطلب من {Status} إلى Processing."));
        }

        Status = OrderStatus.Processing;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkShipped(DateTimeOffset nowUtc)
    {
        // Per D-06: Order stays Confirmed until merchant prepares (Processing) OR shipment is picked up.
        if (Status is not (OrderStatus.Confirmed or OrderStatus.Processing))
        {
            return Result.Failure(Error.Conflict("order.invalid_transition", $"لا يمكن نقل الطلب من {Status} إلى Shipped."));
        }

        Status = OrderStatus.Shipped;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkCompleted(DateTimeOffset nowUtc)
    {
        if (Status != OrderStatus.Shipped)
        {
            return Result.Failure(Error.Conflict("order.invalid_transition", $"لا يمكن إكمال الطلب من الحالة {Status}."));
        }

        Status = OrderStatus.Completed;
        CompletedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}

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
