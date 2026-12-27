using Microsoft.Extensions.Caching.Hybrid;
using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.Services.Caching;

public sealed class HybridCatalogCacheInvalidator(HybridCache cache) : ICatalogCacheInvalidator
{
    public async Task InvalidateStoreAsync(Guid storeId, string slug, CancellationToken ct = default)
    {
        await cache.RemoveByTagAsync($"store:{storeId:N}", ct);
        await cache.RemoveAsync($"storefront:catalog:{storeId:N}", ct);
    }
}
