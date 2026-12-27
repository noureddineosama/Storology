using Storology.Domain.Common;

namespace Storology.Domain.Stores;

public sealed class StorePaymentSettings : Entity
{
    public Guid StoreId { get; private set; }
    public bool PaymobCardEnabled { get; private set; }
    public string? PublicKey { get; private set; }
    public string? SecretKeyEncrypted { get; private set; }
    public string? HmacSecretEncrypted { get; private set; }
    public string? CardIntegrationId { get; private set; }
    public bool UseFakeGateway { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    private StorePaymentSettings() { }

    public static StorePaymentSettings CreateDefault(Guid storeId, bool useFakeGateway, DateTimeOffset nowUtc)
    {
        return new StorePaymentSettings
        {
            StoreId = storeId,
            PaymobCardEnabled = true,
            UseFakeGateway = useFakeGateway,
            UpdatedAtUtc = nowUtc
        };
    }

    public void Update(
        bool paymobCardEnabled,
        string? publicKey,
        string? secretKeyEncrypted,
        string? hmacSecretEncrypted,
        string? cardIntegrationId,
        bool useFakeGateway,
        DateTimeOffset nowUtc)
    {
        PaymobCardEnabled = paymobCardEnabled;
        PublicKey = publicKey?.Trim();
        if (!string.IsNullOrEmpty(secretKeyEncrypted))
        {
            SecretKeyEncrypted = secretKeyEncrypted;
        }

        if (!string.IsNullOrEmpty(hmacSecretEncrypted))
        {
            HmacSecretEncrypted = hmacSecretEncrypted;
        }

        CardIntegrationId = cardIntegrationId?.Trim();
        UseFakeGateway = useFakeGateway;
        UpdatedAtUtc = nowUtc;
    }
}
