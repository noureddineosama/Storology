using Storology.Domain.Enums;
using Storology.Domain.Primitives;

namespace Storology.Domain.Events;

public sealed record OrderPlacedEvent(
    Guid StoreId,
    Guid OrderId,
    string OrderNumber,
    long TotalPiasters,
    DateTimeOffset OccurredAtUtc) : IDomainEvent
{
    public Guid EventId { get; } = Guid.CreateVersion7();
}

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

public sealed record OrderConfirmedEvent(
    Guid StoreId,
    Guid OrderId,
    string OrderNumber,
    long TotalPiasters,
    DateTimeOffset OccurredAtUtc) : IDomainEvent
{
    public Guid EventId { get; } = Guid.CreateVersion7();
}

public sealed record ShipmentStatusChangedEvent(
    Guid StoreId,
    Guid OrderId,
    Guid ShipmentId,
    string TrackingNumber,
    ShipmentStatus PreviousStatus,
    ShipmentStatus NewStatus,
    DateTimeOffset OccurredAtUtc) : IDomainEvent
{
    public Guid EventId { get; } = Guid.CreateVersion7();
}
