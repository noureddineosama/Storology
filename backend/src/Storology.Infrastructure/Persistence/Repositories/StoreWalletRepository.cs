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

public sealed class StoreWalletRepository(StorologyDbContext db) : IStoreWalletRepository
{
    public Task<StoreWallet?> GetForUpdateAsync(Guid storeId, CancellationToken ct = default) =>
        db.StoreWallets
            .FromSql($"SELECT *, xmin FROM store_wallets WHERE \"StoreId\" = {storeId} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

    public Task<bool> CommissionEntryExistsAsync(Guid orderId, CancellationToken ct = default) =>
        db.WalletEntries.AnyAsync(x => x.OrderId == orderId && x.EntryType == WalletEntryType.OrderCommission, ct);

    public void AddWallet(StoreWallet wallet) => db.StoreWallets.Add(wallet);

    public void AddEntry(WalletEntry entry) => db.WalletEntries.Add(entry);
}
