using FluentValidation;
using Storology.Application.Ports;
using Storology.Common;
using Storology.Domain.Entities;
using Storology.Domain.ValueObjects;

namespace Storology.Application.Features.Stores.Commands.UpsertStore;

public sealed record UpsertStoreCommand(
    Guid MerchantId,
    string Name,
    string Slug,
    string Category,
    string? Tagline,
    string? Description,
    string? LogoUrl,
    string? CoverUrl,
    string OwnerName,
    string ContactEmail,
    string ContactPhone,
    string? WhatsApp,
    string Governorate,
    string? PickupAddress,
    long FlatShippingFeePiasters,
    string DeliveryEta,
    string? ReturnPolicy,
    string? PrivacyPolicy,
    bool DefaultFakeGateway);

public sealed record StoreDto(
    Guid StoreId,
    string Name,
    string Slug,
    string Category,
    string? Tagline,
    string? Description,
    string? LogoUrl,
    string? CoverUrl,
    string OwnerName,
    string ContactEmail,
    string ContactPhone,
    string? WhatsApp,
    string Governorate,
    string? PickupAddress,
    long FlatShippingFeePiasters,
    string Currency,
    string DeliveryEta,
    string? ReturnPolicy,
    string? PrivacyPolicy);

public sealed class UpsertStoreValidator : AbstractValidator<UpsertStoreCommand>
{
    public UpsertStoreValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MinimumLength(2).MaximumLength(160);
        RuleFor(x => x.Slug).NotEmpty().MinimumLength(2).MaximumLength(60);
        RuleFor(x => x.OwnerName).NotEmpty().MaximumLength(120);
        RuleFor(x => x.ContactEmail).NotEmpty().EmailAddress().MaximumLength(200);
        RuleFor(x => x.ContactPhone).NotEmpty().MaximumLength(30);
        RuleFor(x => x.FlatShippingFeePiasters).GreaterThanOrEqualTo(0);
    }
}

public sealed class UpsertStoreHandler(
    IStoreRepository stores,
    IStorePaymentSettingsRepository paymentSettings,
    IStoreWalletRepository wallets,
    IIdentityAuthService identityAuth,
    ICatalogCacheInvalidator cacheInvalidator,
    IUnitOfWork uow,
    IClock clock)
{
    public const long SeedWalletBalancePiasters = 10_000; // 100.00 EGP seeded test balance

    public async Task<Result<StoreDto>> Handle(UpsertStoreCommand cmd, CancellationToken ct)
    {
        var slugResult = StoreSlug.Create(cmd.Slug);
        if (slugResult.IsFailure)
        {
            return slugResult.Error;
        }

        var existing = await stores.GetByMerchantIdAsync(cmd.MerchantId, ct);
        if (await stores.SlugExistsAsync(slugResult.Value.Value, existing?.Id, ct))
        {
            return Error.Conflict("store.slug_taken", "رابط المتجر مستخدم بالفعل. اختر رابطًا آخر.");
        }

        var now = clock.UtcNow;
        Store store;
        string? oldSlug = null;

        if (existing is null)
        {
            var createResult = Store.Create(
                cmd.MerchantId,
                cmd.Name,
                slugResult.Value.Value,
                cmd.OwnerName,
                cmd.ContactEmail,
                cmd.ContactPhone,
                cmd.FlatShippingFeePiasters,
                now);
            if (createResult.IsFailure)
            {
                return createResult.Error;
            }

            store = createResult.Value;
            store.UpdateProfile(
                cmd.Name, slugResult.Value.Value, cmd.Category, cmd.Tagline, cmd.Description,
                cmd.LogoUrl, cmd.CoverUrl, cmd.OwnerName, cmd.ContactEmail, cmd.ContactPhone,
                cmd.WhatsApp, cmd.Governorate, cmd.PickupAddress, cmd.FlatShippingFeePiasters,
                cmd.DeliveryEta, cmd.ReturnPolicy, cmd.PrivacyPolicy, now);

            stores.Add(store);
            paymentSettings.Add(StorePaymentSettings.CreateDefault(store.Id, cmd.DefaultFakeGateway, now));

            var (wallet, seedEntry) = StoreWallet.CreateWithSeedBalance(store.Id, SeedWalletBalancePiasters, now);
            wallets.AddWallet(wallet);
            wallets.AddEntry(seedEntry);
        }
        else
        {
            oldSlug = existing.Slug;
            store = existing;
            var updateResult = store.UpdateProfile(
                cmd.Name, slugResult.Value.Value, cmd.Category, cmd.Tagline, cmd.Description,
                cmd.LogoUrl, cmd.CoverUrl, cmd.OwnerName, cmd.ContactEmail, cmd.ContactPhone,
                cmd.WhatsApp, cmd.Governorate, cmd.PickupAddress, cmd.FlatShippingFeePiasters,
                cmd.DeliveryEta, cmd.ReturnPolicy, cmd.PrivacyPolicy, now);
            if (updateResult.IsFailure)
            {
                return updateResult.Error;
            }
        }

        await uow.CommitAsync(ct);
        await identityAuth.RefreshStoreClaimAsync(cmd.MerchantId, store.Id, ct);
        await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);
        if (oldSlug is not null && oldSlug != store.Slug)
        {
            await cacheInvalidator.InvalidateStoreAsync(store.Id, oldSlug, ct);
        }

        return ToDto(store);
    }

    internal static StoreDto ToDto(Store s) => new(
        s.Id, s.Name, s.Slug, s.Category, s.Tagline, s.Description, s.LogoUrl, s.CoverUrl,
        s.OwnerName, s.ContactEmail, s.ContactPhone, s.WhatsApp, s.Governorate, s.PickupAddress,
        s.FlatShippingFeePiasters, s.Currency, s.DeliveryEta, s.ReturnPolicy, s.PrivacyPolicy);
}
