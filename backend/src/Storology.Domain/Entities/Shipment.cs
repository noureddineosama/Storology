using Storology.Domain.Common;
using Storology.Domain.Enums;
using Storology.Domain.Events;
using Storology.Domain.Primitives;

namespace Storology.Domain.Entities;

public sealed class Shipment : AggregateRoot
{
    private readonly List<ShipmentEvent> _events = [];

    public Guid StoreId { get; private set; }
    public Guid OrderId { get; private set; }
    public string Carrier { get; private set; } = "Mock Shipping";
    public string TrackingNumber { get; private set; } = string.Empty;
    public ShipmentStatus Status { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public DateTimeOffset EtaFromUtc { get; private set; }
    public DateTimeOffset EtaToUtc { get; private set; }
    public uint Version { get; private set; }

    public IReadOnlyCollection<ShipmentEvent> Events => _events.AsReadOnly();

    private Shipment() { }

    public static Shipment Create(
        Guid storeId,
        Guid orderId,
        string trackingNumber,
        string carrier,
        DateTimeOffset nowUtc)
    {
        var shipment = new Shipment
        {
            StoreId = storeId,
            OrderId = orderId,
            Carrier = carrier,
            TrackingNumber = trackingNumber,
            Status = ShipmentStatus.Created,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            EtaFromUtc = nowUtc.AddDays(2),
            EtaToUtc = nowUtc.AddDays(4)
        };

        shipment._events.Add(ShipmentEvent.Create(
            storeId,
            shipment.Id,
            ShipmentStatus.Created,
            "تم إنشاء الشحنة",
            $"تم تسجيل الشحنة برقم تتبع {trackingNumber} لدى {carrier}.",
            nowUtc));

        shipment.Raise(new ShipmentStatusChangedEvent(
            storeId, orderId, shipment.Id, trackingNumber, ShipmentStatus.Created, ShipmentStatus.Created, nowUtc));

        return shipment;
    }

    public Result TransitionTo(ShipmentStatus nextStatus, DateTimeOffset nowUtc)
    {
        var expectedNext = Status switch
        {
            ShipmentStatus.Created => ShipmentStatus.PickedUp,
            ShipmentStatus.PickedUp => ShipmentStatus.InTransit,
            ShipmentStatus.InTransit => ShipmentStatus.OutForDelivery,
            ShipmentStatus.OutForDelivery => ShipmentStatus.Delivered,
            _ => (ShipmentStatus?)null
        };

        if (expectedNext is null || nextStatus != expectedNext.Value)
        {
            return Result.Failure(Error.Conflict(
                "shipment.invalid_transition",
                $"لا يمكن نقل الشحنة من {Status} إلى {nextStatus}."));
        }

        var previous = Status;
        Status = nextStatus;
        UpdatedAtUtc = nowUtc;

        var (title, desc) = DescribeStatus(nextStatus);
        _events.Add(ShipmentEvent.Create(StoreId, Id, nextStatus, title, desc, nowUtc));
        Raise(new ShipmentStatusChangedEvent(StoreId, OrderId, Id, TrackingNumber, previous, nextStatus, nowUtc));
        return Result.Success();
    }

    public Result AdvanceNext(DateTimeOffset nowUtc)
    {
        var next = Status switch
        {
            ShipmentStatus.Created => ShipmentStatus.PickedUp,
            ShipmentStatus.PickedUp => ShipmentStatus.InTransit,
            ShipmentStatus.InTransit => ShipmentStatus.OutForDelivery,
            ShipmentStatus.OutForDelivery => ShipmentStatus.Delivered,
            _ => (ShipmentStatus?)null
        };

        if (next is null)
        {
            return Result.Failure(Error.Conflict("shipment.already_delivered", "تم تسليم الشحنة بالفعل."));
        }

        return TransitionTo(next.Value, nowUtc);
    }

    private static (string Title, string Description) DescribeStatus(ShipmentStatus status) => status switch
    {
        ShipmentStatus.PickedUp => ("استلمتها شركة الشحن", "تم استلام الطرد من التاجر وتسجيله في مركز الفرز."),
        ShipmentStatus.InTransit => ("في الطريق", "الشحنة في طريقها إلى مدينة العميل."),
        ShipmentStatus.OutForDelivery => ("خرجت للتسليم", "المندوب في طريقه لتسليم الشحنة للعميل."),
        ShipmentStatus.Delivered => ("تم التسليم", "تم تسليم الشحنة بنجاح للعميل."),
        _ => ("تم إنشاء الشحنة", "تم إنشاء الشحنة.")
    };
}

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
