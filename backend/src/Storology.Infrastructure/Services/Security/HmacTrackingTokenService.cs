using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Storology.Application.Common.Interfaces;
using Storology.Infrastructure.Options;

namespace Storology.Infrastructure.Services.Security;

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
