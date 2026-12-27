using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;
using Storology.Domain.Enums;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class StoreWalletRepository(StorologyDbContext db) : IStoreWalletRepository
{
    public Task<StoreWallet?> GetForUpdateAsync(Guid storeId, CancellationToken ct = default) =>
        db.StoreWallets
            .FromSql($"SELECT * FROM store_wallets WHERE \"StoreId\" = {storeId} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

    public Task<bool> CommissionEntryExistsAsync(Guid orderId, CancellationToken ct = default) =>
        db.WalletEntries.AnyAsync(x => x.OrderId == orderId && x.EntryType == WalletEntryType.OrderCommission, ct);

    public void AddWallet(StoreWallet wallet) => db.StoreWallets.Add(wallet);

    public void AddEntry(WalletEntry entry) => db.WalletEntries.Add(entry);
}
