using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;

namespace Storology.Domain.Catalog;

public sealed class StockReservation : Entity
{
    public Guid StoreId { get; private set; }
    public Guid OrderId { get; private set; }
    public Guid VariantId { get; private set; }
    public int Quantity { get; private set; }
    public StockReservationStatus Status { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset ExpiresAtUtc { get; private set; }

    private StockReservation() { }

    public static StockReservation Create(
        Guid storeId,
        Guid orderId,
        Guid variantId,
        int quantity,
        DateTimeOffset nowUtc,
        TimeSpan ttl)
    {
        return new StockReservation
        {
            StoreId = storeId,
            OrderId = orderId,
            VariantId = variantId,
            Quantity = quantity,
            Status = StockReservationStatus.Active,
            CreatedAtUtc = nowUtc,
            ExpiresAtUtc = nowUtc.Add(ttl)
        };
    }

    public Result MarkCommitted()
    {
        if (Status != StockReservationStatus.Active)
        {
            return Result.Failure(Error.Conflict("reservation.not_active", "حجز المخزون غير نشط."));
        }

        Status = StockReservationStatus.Committed;
        return Result.Success();
    }

    public void MarkReleased()
    {
        if (Status == StockReservationStatus.Active)
        {
            Status = StockReservationStatus.Released;
        }
    }

    public void MarkExpired()
    {
        if (Status == StockReservationStatus.Active)
        {
            Status = StockReservationStatus.Expired;
        }
    }
}
