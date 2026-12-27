using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class OrderRepository(StorologyDbContext db) : IOrderRepository
{
    public Task<Order?> GetByIdWithItemsAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        db.Orders.Include(x => x.Items).FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == orderId, ct);

    public Task<Order?> GetByIdGlobalWithItemsAsync(Guid orderId, CancellationToken ct = default) =>
        db.Orders.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == orderId, ct);

    public async Task<string> GenerateNextOrderNumberAsync(Guid storeId, CancellationToken ct = default)
    {
        var count = await db.Orders.CountAsync(x => x.StoreId == storeId, ct);
        return $"ST-{1001 + count}";
    }

    public void Add(Order order) => db.Orders.Add(order);
}
