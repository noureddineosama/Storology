using Storology.Domain.Common;
using Storology.Domain.Shipments.Enums;

namespace Storology.Domain.Shipments.Events;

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
