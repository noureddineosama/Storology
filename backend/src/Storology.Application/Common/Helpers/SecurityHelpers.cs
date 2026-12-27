using System.Security.Cryptography;
using System.Text;

namespace Storology.Application.Common.Helpers;

public static class SecurityHelpers
{
    public static string Sha256Hex(string input) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(input)));

    public static string GenerateSixDigitOtp() =>
        RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
}
