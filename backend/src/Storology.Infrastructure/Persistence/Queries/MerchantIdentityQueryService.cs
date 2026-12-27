using Microsoft.EntityFrameworkCore;
using Storology.Application.Features.Identity.Dtos;
using Storology.Application.Features.Identity.Queries.GetCurrentMerchant;

namespace Storology.Infrastructure.Persistence.Queries;

public sealed class MerchantIdentityQueryService(StorologyDbContext db) : IMerchantIdentityQueryService
{
    public async Task<CurrentMerchantDto?> GetCurrentMerchantAsync(Guid merchantId, CancellationToken ct = default)
    {
        var merchant = await db.Merchants
            .AsNoTracking()
            .Where(m => m.Id == merchantId)
            .Select(m => new { m.Id, m.Email, m.FullName, m.EmailVerified })
            .FirstOrDefaultAsync(ct);

        if (merchant is null)
        {
            return null;
        }

        var store = await db.Stores
            .AsNoTracking()
            .Where(s => s.MerchantId == merchantId)
            .Select(s => new CurrentStoreSummaryDto(s.Id, s.Name, s.Slug, s.FlatShippingFeePiasters, s.Currency))
            .FirstOrDefaultAsync(ct);

        return new CurrentMerchantDto(merchant.Id, merchant.Email, merchant.FullName, merchant.EmailVerified, store);
    }
}
