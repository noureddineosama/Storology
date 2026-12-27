using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;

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
        // Serialize daily tracking-number generation atomically in PostgreSQL
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(774123)", ct);
        var prefix = $"MSH-{utcDate:yyyyMMdd}-";
        var count = await db.Shipments.CountAsync(x => x.TrackingNumber.StartsWith(prefix), ct);
        return $"{prefix}{count + 1:D4}";
    }

    public void Add(Shipment shipment) => db.Shipments.Add(shipment);
}
