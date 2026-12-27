using Microsoft.EntityFrameworkCore;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Application.Features.Wallet.Queries.GetMerchantWallet;
using Storology.Domain.Enums;

namespace Storology.Infrastructure.Persistence.Queries;

public sealed class MerchantWalletQueryService(StorologyDbContext db) : IMerchantWalletQueryService
{
    public async Task<MerchantWalletDto> GetWalletAsync(Guid storeId, CancellationToken ct = default)
    {
        var balance = await db.StoreWallets.AsNoTracking()
            .Where(w => w.StoreId == storeId)
            .Select(w => (long?)w.BalancePiasters)
            .FirstOrDefaultAsync(ct) ?? 0;

        var entries = await db.WalletEntries.AsNoTracking()
            .Where(e => e.StoreId == storeId)
            .OrderByDescending(e => e.CreatedAtUtc)
            .Select(e => new WalletEntryDto(
                e.Id,
                e.OrderId,
                e.EntryType.ToString(),
                e.AmountPiasters,
                e.BalanceAfterPiasters,
                e.DescriptionAr,
                e.CreatedAtUtc))
            .ToListAsync(ct);

        var totalCommissions = entries
            .Where(e => e.EntryType == nameof(WalletEntryType.OrderCommission))
            .Sum(e => -e.AmountPiasters);

        return new MerchantWalletDto(balance, totalCommissions, 1.0m, "EGP", entries);
    }
}
