using Microsoft.AspNetCore.Authorization;

namespace Storology.Api.Security;

/// <summary>
/// Requires the authenticated merchant to own a configured store.
/// </summary>
public sealed class StoreOwnerRequirement : IAuthorizationRequirement;
