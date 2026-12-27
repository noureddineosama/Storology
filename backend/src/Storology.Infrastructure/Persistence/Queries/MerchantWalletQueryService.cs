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
using Storology.Application.Common.Models;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Application.Features.Wallet.Queries.GetMerchantWallet;

namespace Storology.Infrastructure.Persistence.Queries;

public sealed class MerchantWalletQueryService(StorologyDbContext db) : IMerchantWalletQueryService
{
    public async Task<MerchantWalletDto> GetWalletAsync(Guid storeId, PaginationParams pagination, CancellationToken ct = default)
    {
        var balance = await db.StoreWallets.AsNoTracking()
            .Where(w => w.StoreId == storeId)
            .Select(w => (long?)w.BalancePiasters)
            .FirstOrDefaultAsync(ct) ?? 0;

        var entriesQuery = db.WalletEntries.AsNoTracking().Where(e => e.StoreId == storeId);

        var totalCount = await entriesQuery.CountAsync(ct);

        var totalCommissions = await entriesQuery
            .Where(e => e.EntryType == WalletEntryType.OrderCommission)
            .SumAsync(e => (long?)(-e.AmountPiasters), ct) ?? 0;

        var entries = await entriesQuery
            .OrderByDescending(e => e.CreatedAtUtc)
            .Skip(pagination.Skip)
            .Take(pagination.PageSize)
            .Select(e => new WalletEntryDto(
                e.Id,
                e.OrderId,
                e.EntryType.ToString(),
                e.AmountPiasters,
                e.BalanceAfterPiasters,
                e.DescriptionAr,
                e.CreatedAtUtc))
            .ToListAsync(ct);

        return new MerchantWalletDto(
            balance,
            totalCommissions,
            1.0m,
            "EGP",
            entries,
            new PaginationMeta(pagination.Page, pagination.PageSize, totalCount));
    }
}
