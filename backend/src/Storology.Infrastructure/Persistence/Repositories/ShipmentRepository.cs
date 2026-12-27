using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class ShipmentRepository(StorologyDbContext db) : IShipmentRepository
{
    public Task<Shipment?> GetByOrderIdAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        db.Shipments.Include(x => x.Events).FirstOrDefaultAsync(x => x.StoreId == storeId && x.OrderId == orderId, ct);

    public Task<Shipment?> GetByIdWithEventsAsync(Guid storeId, Guid shipmentId, CancellationToken ct = default) =>
        db.Shipments.Include(x => x.Events).FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == shipmentId, ct);

    public async Task<IReadOnlyList<Shipment>> ListByStoreAsync(Guid storeId, CancellationToken ct = default) =>
        await db.Shipments
            .Include(x => x.Events)
            .Where(x => x.StoreId == storeId)
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToListAsync(ct);

    public async Task<string> GenerateNextTrackingNumberAsync(DateOnly utcDate, CancellationToken ct = default)
    {
        var prefix = $"MSH-{utcDate:yyyyMMdd}-";
        var count = await db.Shipments.CountAsync(x => x.TrackingNumber.StartsWith(prefix), ct);
        return $"{prefix}{count + 1:D4}";
    }

    public void Add(Shipment shipment) => db.Shipments.Add(shipment);
}
