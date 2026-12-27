using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class StorePaymentSettingsRepository(StorologyDbContext db) : IStorePaymentSettingsRepository
{
    public Task<StorePaymentSettings?> GetByStoreIdAsync(Guid storeId, CancellationToken ct = default) =>
        db.StorePaymentSettings.FirstOrDefaultAsync(x => x.StoreId == storeId, ct);

    public void Add(StorePaymentSettings settings) => db.StorePaymentSettings.Add(settings);
}
