using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Mappings;
using Storology.Application.Features.Stores.Dtos;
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

        return store.ToStoreDto();
    }
}
