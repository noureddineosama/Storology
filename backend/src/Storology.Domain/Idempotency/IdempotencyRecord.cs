using Storology.Domain.Common;

namespace Storology.Domain.Idempotency;

public sealed class IdempotencyRecord : Entity
{
    public Guid StoreId { get; private set; }
    public string Scope { get; private set; } = string.Empty;
    public string Key { get; private set; } = string.Empty;
    public string RequestHash { get; private set; } = string.Empty;
    public int StatusCode { get; private set; }
    public string ResponseBodyJson { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset ExpiresAtUtc { get; private set; }

    private IdempotencyRecord() { }

    public static IdempotencyRecord Create(
        Guid storeId,
        string scope,
        string key,
        string requestHash,
        int statusCode,
        string responseBodyJson,
        DateTimeOffset nowUtc,
        TimeSpan ttl)
    {
        return new IdempotencyRecord
        {
            StoreId = storeId,
            Scope = scope,
            Key = key,
            RequestHash = requestHash,
            StatusCode = statusCode,
            ResponseBodyJson = responseBodyJson,
            CreatedAtUtc = nowUtc,
            ExpiresAtUtc = nowUtc.Add(ttl)
        };
    }
}
