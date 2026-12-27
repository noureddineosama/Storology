using Microsoft.AspNetCore.DataProtection;
using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.Services.Security;

public sealed class DataProtectionSecretProtector(IDataProtectionProvider provider) : ISecretProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("Storology.StoreSecrets.v1");

    public string Protect(string plaintext) => _protector.Protect(plaintext);
    public string Unprotect(string ciphertext) => _protector.Unprotect(ciphertext);
}
