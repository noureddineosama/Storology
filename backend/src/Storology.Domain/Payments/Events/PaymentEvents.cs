using Storology.Domain.Common;

namespace Storology.Domain.Payments.Events;

public sealed record PaymentSucceededEvent(
    Guid StoreId,
    Guid OrderId,
    Guid PaymentAttemptId,
    string Provider,
    string ExternalTransactionId,
    long AmountPiasters,
    DateTimeOffset OccurredAtUtc) : IDomainEvent
{
    public Guid EventId { get; } = Guid.CreateVersion7();
}

public sealed record PaymentFailedEvent(
    Guid StoreId,
    Guid OrderId,
    Guid PaymentAttemptId,
    string Provider,
    string? Reason,
    DateTimeOffset OccurredAtUtc) : IDomainEvent
{
    public Guid EventId { get; } = Guid.CreateVersion7();
}
