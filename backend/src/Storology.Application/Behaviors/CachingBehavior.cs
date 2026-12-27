namespace Storology.Application.Behaviors;

public interface ICacheableQuery
{
    string CacheKey { get; }
    string[] CacheTags { get; }
    TimeSpan Duration { get; }
}

public sealed class CachingBehavior
{
    public static string BuildStoreCatalogKey(Guid storeId) => $"storefront:catalog:{storeId:N}";
    public static string BuildStoreTag(Guid storeId) => $"store:{storeId:N}";
}
