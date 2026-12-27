using System.Security.Claims;

namespace Storology.Api.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetRequiredMerchantId(this ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id)
            ? id
            : throw new UnauthorizedAccessException("Missing merchant identity claim.");
    }
}
