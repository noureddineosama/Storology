using Storology.Domain.Common;

namespace Storology.Domain.Orders.Events;

public sealed record OrderPlacedEvent(
    Guid StoreId,
    Guid OrderId,
    string OrderNumber,
    long TotalPiasters,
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
