using Storology.Domain.Common;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments.Enums;
using Storology.Domain.ValueObjects;

namespace Storology.Domain.Orders;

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

    public PaymentApplicationOutcome ApplyVerifiedPayment(
        Guid paymentAttemptId,
        bool stockSecured,
        DateTimeOffset nowUtc)
    {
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
        if (PaymentStatus == PaymentStatus.Paid || Status != OrderStatus.PendingPayment)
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
