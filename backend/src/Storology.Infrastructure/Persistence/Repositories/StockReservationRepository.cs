using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;
using Storology.Domain.Enums;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class StockReservationRepository(StorologyDbContext db) : IStockReservationRepository
{
    public async Task<bool> TryReserveVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default)
    {
        var affected = await db.Database.ExecuteSqlAsync(
            $"""
             UPDATE product_variants
             SET "StockReserved" = "StockReserved" + {quantity}
             WHERE "Id" = {variantId}
               AND "StoreId" = {storeId}
               AND ("StockOnHand" - "StockReserved") >= {quantity}
             """,
            ct);

        return affected == 1;
    }

    public Task CommitVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default)
    {
        return db.Database.ExecuteSqlAsync(
            $"""
             UPDATE product_variants
             SET "StockOnHand" = "StockOnHand" - {quantity},
                 "StockReserved" = GREATEST(0, "StockReserved" - {quantity})
             WHERE "Id" = {variantId}
               AND "StoreId" = {storeId}
               AND "StockOnHand" >= {quantity}
             """,
            ct);
    }

    public Task ReleaseVariantStockAtomicAsync(Guid storeId, Guid variantId, int quantity, CancellationToken ct = default)
    {
        return db.Database.ExecuteSqlAsync(
            $"""
             UPDATE product_variants
             SET "StockReserved" = GREATEST(0, "StockReserved" - {quantity})
             WHERE "Id" = {variantId}
               AND "StoreId" = {storeId}
             """,
            ct);
    }

    public async Task<IReadOnlyList<StockReservation>> GetByOrderIdAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        await db.StockReservations.Where(x => x.StoreId == storeId && x.OrderId == orderId).ToListAsync(ct);

    public async Task<IReadOnlyList<StockReservation>> GetExpiredActiveAsync(DateTimeOffset nowUtc, int batchSize, CancellationToken ct = default) =>
        await db.StockReservations
            .Where(x => x.Status == StockReservationStatus.Active && x.ExpiresAtUtc <= nowUtc)
            .OrderBy(x => x.ExpiresAtUtc)
            .Take(batchSize)
            .ToListAsync(ct);

    public void Add(StockReservation reservation) => db.StockReservations.Add(reservation);
}
