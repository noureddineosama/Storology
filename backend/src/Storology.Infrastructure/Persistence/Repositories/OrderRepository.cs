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

public sealed class OrderRepository(StorologyDbContext db) : IOrderRepository
{
    public Task<Order?> GetByIdWithItemsAsync(Guid storeId, Guid orderId, CancellationToken ct = default) =>
        db.Orders.Include(x => x.Items).FirstOrDefaultAsync(x => x.StoreId == storeId && x.Id == orderId, ct);

    public Task<Order?> GetByIdGlobalWithItemsAsync(Guid orderId, CancellationToken ct = default) =>
        db.Orders.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == orderId, ct);

    public async Task<string> GenerateNextOrderNumberAsync(Guid storeId, CancellationToken ct = default)
    {
        await db.Database.ExecuteSqlRawAsync("CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1001;", ct);
        var next = await db.Database
            .SqlQueryRaw<long>("SELECT nextval('order_number_seq') AS \"Value\"")
            .FirstAsync(ct);
        return $"ST-{next}";
    }

    public void Add(Order order) => db.Orders.Add(order);
}
