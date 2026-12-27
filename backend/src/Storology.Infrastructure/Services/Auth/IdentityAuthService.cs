using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Common;
using Storology.Infrastructure.Persistence;

namespace Storology.Infrastructure.Services.Auth;

public sealed class IdentityAuthService(
    UserManager<ApplicationUser> userManager,
    IHttpContextAccessor httpContextAccessor) : IIdentityAuthService
{
    public const string StoreIdClaimType = "storology:store_id";

    public async Task<Result<Guid>> CreateUserAsync(string email, string password, CancellationToken ct = default)
    {
        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            UserName = email,
            Email = email,
            EmailConfirmed = false
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            var firstError = result.Errors.FirstOrDefault()?.Description ?? "تعذر إنشاء الحساب.";
            return Error.Validation("auth.create_failed", firstError);
        }

        return user.Id;
    }

    public async Task<Result<Guid>> ValidateCredentialsAsync(string email, string password, CancellationToken ct = default)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            return Error.Unauthorized("auth.invalid_credentials", "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        }

        var valid = await userManager.CheckPasswordAsync(user, password);
        if (!valid)
        {
            return Error.Unauthorized("auth.invalid_credentials", "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        }

        return user.Id;
    }

    public async Task SignInAsync(Guid merchantId, string email, string fullName, Guid? storeId, CancellationToken ct = default)
    {
        var context = httpContextAccessor.HttpContext
            ?? throw new InvalidOperationException("HttpContext is required for cookie sign-in.");

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, merchantId.ToString()),
            new(ClaimTypes.Email, email),
            new(ClaimTypes.Name, fullName)
        };

        if (storeId.HasValue)
        {
            claims.Add(new Claim(StoreIdClaimType, storeId.Value.ToString()));
        }

        var identity = new ClaimsIdentity(claims, IdentityConstants.ApplicationScheme);
        var principal = new ClaimsPrincipal(identity);
        await context.SignInAsync(
            IdentityConstants.ApplicationScheme,
            principal,
            new AuthenticationProperties { IsPersistent = true, ExpiresUtc = DateTimeOffset.UtcNow.AddDays(7) });
    }

    public async Task RefreshStoreClaimAsync(Guid merchantId, Guid storeId, CancellationToken ct = default)
    {
        var context = httpContextAccessor.HttpContext;
        if (context?.User.Identity?.IsAuthenticated != true)
        {
            return;
        }

        var email = context.User.FindFirstValue(ClaimTypes.Email) ?? string.Empty;
        var name = context.User.FindFirstValue(ClaimTypes.Name) ?? string.Empty;
        await SignInAsync(merchantId, email, name, storeId, ct);
    }

    public async Task SignOutAsync(CancellationToken ct = default)
    {
        var context = httpContextAccessor.HttpContext;
        if (context is not null)
        {
            await context.SignOutAsync(IdentityConstants.ApplicationScheme);
        }
    }

    public string HashOtp(string sixDigitCode)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"storology-otp:{sixDigitCode}"));
        return Convert.ToHexStringLower(bytes);
    }

    public bool VerifyOtpHash(string sixDigitCode, string hash)
    {
        var actual = Encoding.UTF8.GetBytes(HashOtp(sixDigitCode));
        var expected = Encoding.UTF8.GetBytes(hash);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }
}
