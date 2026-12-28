using Storology.Domain.Common;
using Storology.Domain.Shipments.Enums;

namespace Storology.Domain.Shipments;

public sealed class ShipmentEvent : Entity
{
    public Guid StoreId { get; private set; }
    public Guid ShipmentId { get; private set; }
    public ShipmentStatus Status { get; private set; }
    public string TitleAr { get; private set; } = string.Empty;
    public string DescriptionAr { get; private set; } = string.Empty;
    public DateTimeOffset OccurredAtUtc { get; private set; }

    private ShipmentEvent() { }

    internal static ShipmentEvent Create(
        Guid storeId,
        Guid shipmentId,
        ShipmentStatus status,
        string titleAr,
        string descriptionAr,
        DateTimeOffset occurredAtUtc)
    {
        return new ShipmentEvent
        {
            StoreId = storeId,
            ShipmentId = shipmentId,
            Status = status,
            TitleAr = titleAr,
            DescriptionAr = descriptionAr,
            OccurredAtUtc = occurredAtUtc
        };
    }
}
