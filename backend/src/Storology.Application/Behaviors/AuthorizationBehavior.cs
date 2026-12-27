using Storology.Application.Common.Errors;
using Storology.Common;

namespace Storology.Application.Behaviors;

public interface IStoreScopedRequest
{
    Guid StoreId { get; }
}

public sealed class AuthorizationBehavior
{
    public static Result EnsureStoreAccess(Guid authenticatedStoreId, IStoreScopedRequest request) =>
        authenticatedStoreId == Guid.Empty || request.StoreId != authenticatedStoreId
            ? Result.Failure(ApplicationErrors.Forbidden)
            : Result.Success();
}
