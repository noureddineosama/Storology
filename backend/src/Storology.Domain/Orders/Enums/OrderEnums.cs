namespace Storology.Domain.Orders.Enums;

public enum OrderStatus
{
    PendingPayment = 0,
    Confirmed = 1,
    Processing = 2,
    Shipped = 3,
    Completed = 4,
    Cancelled = 5
}

public enum PaymentApplicationOutcome
{
    ConfirmedNormal = 0,
    ReactivatedFromCancelled = 1,
    NeedsRefundOutOfStock = 2,
    NeedsRefundDuplicatePayment = 3
}
