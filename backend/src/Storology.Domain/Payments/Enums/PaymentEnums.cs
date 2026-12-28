namespace Storology.Domain.Payments.Enums;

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
