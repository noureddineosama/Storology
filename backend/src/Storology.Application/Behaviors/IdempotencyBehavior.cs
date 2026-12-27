using System.Text.Json;
using Storology.Application.Common.Constants;
using Storology.Application.Common.Errors;
using Storology.Application.Common.Interfaces;
using Storology.Common;
using Storology.Domain.Entities;

namespace Storology.Application.Behaviors;

public interface IIdempotentCommand
{
    string IdempotencyScope { get; }
    string IdempotencyKey { get; }
}

public sealed class IdempotencyBehavior(IIdempotencyRepository repository, IClock clock)
{
    public async Task<Result<TResponse?>> TryGetExistingAsync<TResponse>(
        Guid storeId,
        string scope,
        string key,
        string requestHash,
        CancellationToken ct = default)
        where TResponse : class
    {
        var existing = await repository.GetAsync(storeId, scope, key, ct);
        if (existing is null)
        {
            return Result.Success<TResponse?>(null);
        }

        if (!string.Equals(existing.RequestHash, requestHash, StringComparison.Ordinal))
        {
            return Result.Failure<TResponse?>(ApplicationErrors.IdempotencyMismatch);
        }

        var deserialized = JsonSerializer.Deserialize<TResponse>(existing.ResponseBodyJson);
        return deserialized is not null
            ? Result.Success<TResponse?>(deserialized)
            : Result.Failure<TResponse?>(Error.Failure("idempotency.corrupt", "تعذر استرجاع نتيجة العملية السابقة."));
    }

    public void Record<TResponse>(
        Guid storeId,
        string scope,
        string key,
        string requestHash,
        int statusCode,
        TResponse response)
    {
        repository.Add(IdempotencyRecord.Create(
            storeId,
            scope,
            key,
            requestHash,
            statusCode,
            JsonSerializer.Serialize(response),
            clock.UtcNow,
            ApplicationConstants.IdempotencyTtl));
    }
}
