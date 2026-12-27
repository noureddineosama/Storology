using Storology.Domain.Common;
using Storology.Domain.Primitives;
using Storology.Domain.ValueObjects;

namespace Storology.Domain.Entities;

public sealed class Store : AggregateRoot
{
    public Guid MerchantId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string Category { get; private set; } = "ملابس وأزياء";
    public string? Tagline { get; private set; }
    public string? Description { get; private set; }
    public string? LogoUrl { get; private set; }
    public string? CoverUrl { get; private set; }
    public string OwnerName { get; private set; } = string.Empty;
    public string ContactEmail { get; private set; } = string.Empty;
    public string ContactPhone { get; private set; } = string.Empty;
    public string? WhatsApp { get; private set; }
    public string Governorate { get; private set; } = "القاهرة";
    public string? PickupAddress { get; private set; }
    public long FlatShippingFeePiasters { get; private set; }
    public string Currency { get; private set; } = Money.DefaultCurrency;
    public string DeliveryEta { get; private set; } = "2 إلى 4 أيام عمل";
    public string? ReturnPolicy { get; private set; }
    public string? PrivacyPolicy { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint Version { get; private set; }

    private Store() { }

    public static Result<Store> Create(
        Guid merchantId,
        string name,
        string rawSlug,
        string ownerName,
        string contactEmail,
        string contactPhone,
        long flatShippingFeePiasters,
        DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Error.Validation("store.name_required", "اسم المتجر مطلوب.");
        }

        var slugResult = StoreSlug.Create(rawSlug);
        if (slugResult.IsFailure)
        {
            return slugResult.Error;
        }

        if (flatShippingFeePiasters < 0)
        {
            return Error.Validation("store.shipping_negative", "تكلفة الشحن لا يمكن أن تكون سالبة.");
        }

        return new Store
        {
            MerchantId = merchantId,
            Name = name.Trim(),
            Slug = slugResult.Value.Value,
            OwnerName = ownerName.Trim(),
            ContactEmail = contactEmail.Trim(),
            ContactPhone = contactPhone.Trim(),
            FlatShippingFeePiasters = flatShippingFeePiasters,
            Currency = Money.DefaultCurrency,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc
        };
    }

    public Result UpdateProfile(
        string name,
        string rawSlug,
        string category,
        string? tagline,
        string? description,
        string? logoUrl,
        string? coverUrl,
        string ownerName,
        string contactEmail,
        string contactPhone,
        string? whatsApp,
        string governorate,
        string? pickupAddress,
        long flatShippingFeePiasters,
        string deliveryEta,
        string? returnPolicy,
        string? privacyPolicy,
        DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Result.Failure(Error.Validation("store.name_required", "اسم المتجر مطلوب."));
        }

        var slugResult = StoreSlug.Create(rawSlug);
        if (slugResult.IsFailure)
        {
            return Result.Failure(slugResult.Error);
        }

        if (flatShippingFeePiasters < 0)
        {
            return Result.Failure(Error.Validation("store.shipping_negative", "تكلفة الشحن لا يمكن أن تكون سالبة."));
        }

        Name = name.Trim();
        Slug = slugResult.Value.Value;
        Category = string.IsNullOrWhiteSpace(category) ? Category : category.Trim();
        Tagline = tagline?.Trim();
        Description = description?.Trim();
        LogoUrl = logoUrl?.Trim();
        CoverUrl = coverUrl?.Trim();
        OwnerName = ownerName.Trim();
        ContactEmail = contactEmail.Trim();
        ContactPhone = contactPhone.Trim();
        WhatsApp = whatsApp?.Trim();
        Governorate = string.IsNullOrWhiteSpace(governorate) ? Governorate : governorate.Trim();
        PickupAddress = pickupAddress?.Trim();
        FlatShippingFeePiasters = flatShippingFeePiasters;
        DeliveryEta = string.IsNullOrWhiteSpace(deliveryEta) ? DeliveryEta : deliveryEta.Trim();
        ReturnPolicy = returnPolicy?.Trim();
        PrivacyPolicy = privacyPolicy?.Trim();
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }
}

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
