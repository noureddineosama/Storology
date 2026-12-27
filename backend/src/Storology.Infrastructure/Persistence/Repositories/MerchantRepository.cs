using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class MerchantRepository(StorologyDbContext db) : IMerchantRepository
{
    public Task<Merchant?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Merchants.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Merchant?> GetByEmailAsync(string normalizedEmail, CancellationToken ct = default) =>
        db.Merchants.FirstOrDefaultAsync(x => x.Email == normalizedEmail, ct);

    public void Add(Merchant merchant) => db.Merchants.Add(merchant);
}
