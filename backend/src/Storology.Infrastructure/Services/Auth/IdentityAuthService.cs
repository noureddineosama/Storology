using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Common;
using Storology.Infrastructure.Persistence;

namespace Storology.Infrastructure.Services.Auth;

public sealed class IdentityAuthService(
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager,
    IHttpContextAccessor httpContextAccessor,
    IDataProtectionProvider dataProtectionProvider) : IIdentityAuthService
{
    public const string StoreIdClaimType = "storology:store_id";
    public const string EmailVerifiedClaimType = "storology:email_verified";
    public const string TabTokenHeaderName = "X-Storology-Tab-Token";
    public const string TabTokenProtectorPurpose = "Storology.TabSession.v1";

    private readonly TicketDataFormat _tabTicketFormat =
        new(dataProtectionProvider.CreateProtector(TabTokenProtectorPurpose));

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

        if (!await roleManager.RoleExistsAsync(AppRoles.Merchant))
        {
            await roleManager.CreateAsync(new IdentityRole<Guid>(AppRoles.Merchant));
        }

        await userManager.AddToRoleAsync(user, AppRoles.Merchant);
        return user.Id;
    }

    public async Task<Result<Guid>> ValidateCredentialsAsync(string email, string password, CancellationToken ct = default)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            return Error.Unauthorized("auth.invalid_credentials", "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        }

        if (await userManager.IsLockedOutAsync(user))
        {
            return Error.Unauthorized(
                "auth.account_locked",
                "تم قفل الحساب مؤقتًا لمدة 15 دقيقة بسبب محاولات تسجيل دخول فاشلة متكررة.");
        }

        var valid = await userManager.CheckPasswordAsync(user, password);
        if (!valid)
        {
            await userManager.AccessFailedAsync(user);
            if (await userManager.IsLockedOutAsync(user))
            {
                return Error.Unauthorized(
                    "auth.account_locked",
                    "تم قفل الحساب مؤقتًا لمدة 15 دقيقة بسبب محاولات تسجيل دخول فاشلة متكررة.");
            }

            return Error.Unauthorized("auth.invalid_credentials", "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        }

        await userManager.ResetAccessFailedCountAsync(user);
        return user.Id;
    }

    public async Task<Result> ChangePasswordAsync(
        Guid merchantId,
        string currentPassword,
        string newPassword,
        CancellationToken ct = default)
    {
        var user = await userManager.FindByIdAsync(merchantId.ToString());
        if (user is null)
        {
            return Result.Failure(Error.NotFound("auth.user_not_found", "الحساب غير موجود."));
        }

        var result = await userManager.ChangePasswordAsync(user, currentPassword, newPassword);
        if (!result.Succeeded)
        {
            var firstError = result.Errors.FirstOrDefault()?.Description ?? "تعذر تغيير كلمة المرور.";
            return Result.Failure(Error.Validation("auth.change_password_failed", firstError));
        }

        return Result.Success();
    }

    public async Task SignInAsync(Guid merchantId, string email, string fullName, Guid? storeId, CancellationToken ct = default)
    {
        var context = httpContextAccessor.HttpContext
            ?? throw new InvalidOperationException("HttpContext is required for cookie sign-in.");

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, merchantId.ToString()),
            new(ClaimTypes.Email, email),
            new(ClaimTypes.Name, fullName),
            new(EmailVerifiedClaimType, "true")
        };

        var user = await userManager.FindByIdAsync(merchantId.ToString());
        if (user is not null)
        {
            var roles = await userManager.GetRolesAsync(user);
            foreach (var role in roles)
            {
                claims.Add(new Claim(ClaimTypes.Role, role));
            }

            if (roles.Count == 0)
            {
                claims.Add(new Claim(ClaimTypes.Role, AppRoles.Merchant));
            }
        }
        else
        {
            claims.Add(new Claim(ClaimTypes.Role, AppRoles.Merchant));
        }

        if (storeId.HasValue)
        {
            claims.Add(new Claim(StoreIdClaimType, storeId.Value.ToString()));
        }

        var identity = new ClaimsIdentity(claims, IdentityConstants.ApplicationScheme);
        var principal = new ClaimsPrincipal(identity);
        var props = new AuthenticationProperties { IsPersistent = true, ExpiresUtc = DateTimeOffset.UtcNow.AddDays(7) };
        await context.SignInAsync(
            IdentityConstants.ApplicationScheme,
            principal,
            props);

        // Also issue a Data-Protected per-tab session token so multiple merchants can operate
        // simultaneously in separate browser tabs without overwriting each other's shared cookie.
        var ticket = new AuthenticationTicket(principal, props, IdentityConstants.ApplicationScheme);
        context.Response.Headers[TabTokenHeaderName] = _tabTicketFormat.Protect(ticket);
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
