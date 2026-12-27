using Storology.Application.Features.Stores.Commands.UpsertStore;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;
using Storology.Domain.ValueObjects;

namespace Storology.Application.Features.Stores.Queries.GetMerchantStore;

public sealed record GetMerchantStoreQuery(Guid MerchantId);

public sealed record CheckStoreSlugQuery(Guid MerchantId, string Slug, string? StoreName);

public sealed record CheckStoreSlugResult(bool Available, string NormalizedSlug, string? Reason, string SuggestedSlug);

public sealed class GetMerchantStoreHandler(IStoreRepository stores)
{
    public async Task<Result<StoreDto?>> Handle(GetMerchantStoreQuery query, CancellationToken ct)
    {
        var store = await stores.GetByMerchantIdAsync(query.MerchantId, ct);
        return store is null ? (StoreDto?)null : UpsertStoreHandler.ToDto(store);
    }
}

public sealed class CheckStoreSlugHandler(IStoreRepository stores)
{
    public async Task<Result<CheckStoreSlugResult>> Handle(CheckStoreSlugQuery query, CancellationToken ct)
    {
        var suggested = StoreSlug.SuggestFromName(query.StoreName ?? query.Slug);
        var slugResult = StoreSlug.Create(query.Slug);
        if (slugResult.IsFailure)
        {
            return new CheckStoreSlugResult(false, query.Slug.Trim().ToLowerInvariant(), slugResult.Error.Message, suggested);
        }

        var existingStore = await stores.GetByMerchantIdAsync(query.MerchantId, ct);
        var taken = await stores.SlugExistsAsync(slugResult.Value.Value, existingStore?.Id, ct);
        return new CheckStoreSlugResult(
            !taken,
            slugResult.Value.Value,
            taken ? "ط§ظ„ط±ط§ط¨ط· ظ…ط³طھط®ط¯ظ… ط¨ط§ظ„ظپط¹ظ„." : null,
            suggested);
    }
}
