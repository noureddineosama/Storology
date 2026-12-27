namespace Storology.Domain.Enums;

public enum OrderStatus
{
    PendingPayment = 0,
    Confirmed = 1,
    Processing = 2,
    Shipped = 3,
    Completed = 4,
    Cancelled = 5
}

public enum PaymentStatus
{
    Pending = 0,
    Paid = 1,
    Failed = 2
}

public enum PaymentAttemptStatus
{
    Pending = 0,
    Succeeded = 1,
    Failed = 2
}

public enum ShipmentStatus
{
    Created = 0,
    PickedUp = 1,
    InTransit = 2,
    OutForDelivery = 3,
    Delivered = 4
}

public enum StockReservationStatus
{
    Active = 0,
    Committed = 1,
    Released = 2,
    Expired = 3
}

public enum WalletEntryType
{
    SeedCredit = 0,
    OrderCommission = 1
}
