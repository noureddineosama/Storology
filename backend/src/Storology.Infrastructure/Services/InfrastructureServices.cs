using System.Net;
using System.Net.Mail;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;
using Storology.Infrastructure.Options;
using Storology.Infrastructure.Persistence;

namespace Storology.Infrastructure.Services;

public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}

public sealed class DataProtectionSecretProtector(IDataProtectionProvider provider) : ISecretProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("Storology.StoreSecrets.v1");

    public string Protect(string plaintext) => _protector.Protect(plaintext);
    public string Unprotect(string ciphertext) => _protector.Unprotect(ciphertext);
}

public sealed class HmacTrackingTokenService(IOptions<SecurityOptions> options, IClock clock) : ITrackingTokenService
{
    private readonly byte[] _key = Encoding.UTF8.GetBytes(options.Value.TrackingTokenSecret);

    public string IssueToken(Guid storeId, Guid orderId, TimeSpan ttl)
    {
        var exp = clock.UtcNow.Add(ttl).ToUnixTimeSeconds();
        var payload = $"{storeId:N}|{orderId:N}|{exp}";
        var sig = ComputeHmac(payload);
        return Base64UrlEncode($"{payload}|{sig}");
    }

    public bool TryValidateToken(string token, out Guid storeId, out Guid orderId)
    {
        storeId = Guid.Empty;
        orderId = Guid.Empty;

        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        try
        {
            var decoded = Base64UrlDecode(token);
            var parts = decoded.Split('|');
            if (parts.Length != 4)
            {
                return false;
            }

            var payload = $"{parts[0]}|{parts[1]}|{parts[2]}";
            var expectedSig = ComputeHmac(payload);
            var actualBytes = Encoding.UTF8.GetBytes(parts[3]);
            var expectedBytes = Encoding.UTF8.GetBytes(expectedSig);

            if (!CryptographicOperations.FixedTimeEquals(actualBytes, expectedBytes))
            {
                return false;
            }

            if (!long.TryParse(parts[2], out var exp) || clock.UtcNow.ToUnixTimeSeconds() > exp)
            {
                return false;
            }

            return Guid.TryParse(parts[0], out storeId) && Guid.TryParse(parts[1], out orderId);
        }
        catch
        {
            return false;
        }
    }

    private string ComputeHmac(string payload)
    {
        var hash = HMACSHA256.HashData(_key, Encoding.UTF8.GetBytes(payload));
        return Convert.ToHexStringLower(hash);
    }

    private static string Base64UrlEncode(string input) =>
        Convert.ToBase64String(Encoding.UTF8.GetBytes(input)).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static string Base64UrlDecode(string input)
    {
        var padded = input.Replace('-', '+').Replace('_', '/');
        padded += (padded.Length % 4) switch { 2 => "==", 3 => "=", _ => "" };
        return Encoding.UTF8.GetString(Convert.FromBase64String(padded));
    }
}

public sealed class SmtpEmailSender(IOptions<EmailOptions> options) : IEmailSender
{
    public async Task SendVerificationCodeAsync(string toEmail, string merchantName, string sixDigitCode, CancellationToken ct = default)
    {
        var opts = options.Value;
        using var message = new MailMessage
        {
            From = new MailAddress(opts.FromAddress, opts.FromName),
            Subject = $"ظƒظˆط¯ ط§ظ„طھط­ظ‚ظ‚ ظ„ط­ط³ط§ط¨ظƒ ظپظٹ Storology: {sixDigitCode}",
            IsBodyHtml = true,
            Body = $"""
                    <div dir="rtl" style="font-family: sans-serif; padding: 24px; background: #F6F7F7; color: #0B1210;">
                      <h2 style="color: #0B6B53;">ط£ظ‡ظ„ظ‹ط§ {WebUtility.HtmlEncode(merchantName)}</h2>
                      <p>ظƒظˆط¯ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط®ط§طµ ط¨ط¨ط±ظٹط¯ظƒ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ ظپظٹ <strong>Storology</strong> ظ‡ظˆ:</p>
                      <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; padding: 16px 24px; background: #0A100F; color: #57E3B5; border-radius: 16px; display: inline-block; direction: ltr;">
                        {sixDigitCode}
                      </div>
                      <p style="color: #5B6964; margin-top: 16px;">ط§ظ„ظƒظˆط¯ طµط§ظ„ط­ ظ„ظ…ط¯ط© 15 ط¯ظ‚ظٹظ‚ط©.</p>
                    </div>
                    """
        };
        message.To.Add(new MailAddress(toEmail, merchantName));

        using var client = new SmtpClient(opts.SmtpHost, opts.SmtpPort)
        {
            EnableSsl = opts.UseSsl
        };

        if (!string.IsNullOrEmpty(opts.Username))
        {
            client.Credentials = new NetworkCredential(opts.Username, opts.Password ?? string.Empty);
        }

        await client.SendMailAsync(message, ct);
    }
}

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
            var firstError = result.Errors.FirstOrDefault()?.Description ?? "طھط¹ط°ط± ط¥ظ†ط´ط§ط، ط§ظ„ط­ط³ط§ط¨.";
            return Error.Validation("auth.create_failed", firstError);
        }

        return user.Id;
    }

    public async Task<Result<Guid>> ValidateCredentialsAsync(string email, string password, CancellationToken ct = default)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            return Error.Unauthorized("auth.invalid_credentials", "ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ ط£ظˆ ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط؛ظٹط± طµط­ظٹط­ط©.");
        }

        var valid = await userManager.CheckPasswordAsync(user, password);
        if (!valid)
        {
            return Error.Unauthorized("auth.invalid_credentials", "ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ ط£ظˆ ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط؛ظٹط± طµط­ظٹط­ط©.");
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
