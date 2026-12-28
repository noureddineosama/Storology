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

public sealed class StorePaymentSettingsRepository(StorologyDbContext db) : IStorePaymentSettingsRepository
{
    public Task<StorePaymentSettings?> GetByStoreIdAsync(Guid storeId, CancellationToken ct = default) =>
        db.StorePaymentSettings.FirstOrDefaultAsync(x => x.StoreId == storeId, ct);

    public void Add(StorePaymentSettings settings) => db.StorePaymentSettings.Add(settings);
}
