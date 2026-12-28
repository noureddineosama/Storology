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
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Payments.Dtos;

namespace Storology.Application.Features.Payments.Commands.UpdatePaymentSettings;

public sealed record UpdatePaymentSettingsCommand(
    Guid StoreId,
    bool PaymobCardEnabled,
    string? PublicKey,
    string? SecretKey,
    string? HmacSecret,
    string? CardIntegrationId,
    bool UseFakeGateway,
    bool IsDevelopmentEnvironment,
    string PublicApiBaseUrl = "");

public sealed record GetPaymentSettingsQuery(Guid StoreId, string PublicApiBaseUrl, bool IsDevelopmentEnvironment);

public sealed class UpdatePaymentSettingsHandler(
    IStorePaymentSettingsRepository repo,
    ISecretProtector secretProtector,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<PaymentSettingsDto>> Handle(UpdatePaymentSettingsCommand cmd, CancellationToken ct)
    {
        var trimmedPublicKey = string.IsNullOrWhiteSpace(cmd.PublicKey) ? null : cmd.PublicKey.Trim();
        var trimmedSecretKey = string.IsNullOrWhiteSpace(cmd.SecretKey) ? null : cmd.SecretKey.Trim();
        var trimmedHmac = string.IsNullOrWhiteSpace(cmd.HmacSecret) ? null : cmd.HmacSecret.Trim();
        var trimmedIntegrationId = string.IsNullOrWhiteSpace(cmd.CardIntegrationId) ? null : cmd.CardIntegrationId.Trim();

        // Enforce Paymob Test Mode Only: reject live production keys
        if (trimmedPublicKey is not null &&
            !trimmedPublicKey.StartsWith("egy_pk_test_", StringComparison.OrdinalIgnoreCase))
        {
            return Error.Validation(
                "paymob.test_mode_only",
                "وضع الاختبار فقط مفعّل حاليًا — يجب استخدام Public Key التجريبي الذي يبدأ بـ egy_pk_test_.");
        }

        if (trimmedSecretKey is not null &&
            !trimmedSecretKey.StartsWith("egy_sk_test_", StringComparison.OrdinalIgnoreCase))
        {
            return Error.Validation(
                "paymob.test_mode_only",
                "وضع الاختبار فقط مفعّل حاليًا — يجب استخدام Secret Key التجريبي الذي يبدأ بـ egy_sk_test_.");
        }

        if (trimmedIntegrationId is not null &&
            (!int.TryParse(trimmedIntegrationId, out var parsedId) || parsedId <= 0))
        {
            return Error.Validation(
                "paymob.invalid_integration_id",
                "معرّف التكامل (Card Integration ID) يجب أن يكون رقمًا صحيحًا موجبًا.");
        }

        var allowFake = cmd.IsDevelopmentEnvironment && cmd.UseFakeGateway;
        var encryptedSecret = trimmedSecretKey is null ? null : secretProtector.Protect(trimmedSecretKey);
        var encryptedHmac = trimmedHmac is null ? null : secretProtector.Protect(trimmedHmac);

        var settings = await repo.GetByStoreIdAsync(cmd.StoreId, ct);
        if (settings is null)
        {
            settings = StorePaymentSettings.CreateDefault(cmd.StoreId, allowFake, clock.UtcNow);
            settings.Update(cmd.PaymobCardEnabled, trimmedPublicKey, encryptedSecret, encryptedHmac, trimmedIntegrationId, allowFake, clock.UtcNow);
            repo.Add(settings);
        }
        else
        {
            settings.Update(cmd.PaymobCardEnabled, trimmedPublicKey, encryptedSecret, encryptedHmac, trimmedIntegrationId, allowFake, clock.UtcNow);
        }

        await uow.CommitAsync(ct);

        var providerSegment = allowFake ? "fake" : "paymob";
        var webhookUrl = string.IsNullOrWhiteSpace(cmd.PublicApiBaseUrl)
            ? $"/api/webhooks/{providerSegment}"
            : $"{cmd.PublicApiBaseUrl.TrimEnd('/')}/api/webhooks/{providerSegment}";

        return new PaymentSettingsDto(
            settings.PaymobCardEnabled,
            settings.PublicKey,
            !string.IsNullOrEmpty(settings.SecretKeyEncrypted),
            !string.IsNullOrEmpty(settings.HmacSecretEncrypted),
            settings.CardIntegrationId,
            settings.UseFakeGateway,
            cmd.IsDevelopmentEnvironment,
            webhookUrl);
    }
}

public sealed class GetPaymentSettingsHandler(IStorePaymentSettingsRepository repo)
{
    public async Task<Result<PaymentSettingsDto>> Handle(GetPaymentSettingsQuery query, CancellationToken ct)
    {
        var settings = await repo.GetByStoreIdAsync(query.StoreId, ct);
        var providerSegment = (query.IsDevelopmentEnvironment && (settings?.UseFakeGateway ?? true)) ? "fake" : "paymob";
        var webhookUrl = $"{query.PublicApiBaseUrl.TrimEnd('/')}/api/webhooks/{providerSegment}";

        if (settings is null)
        {
            return new PaymentSettingsDto(
                true, null, false, false, null,
                query.IsDevelopmentEnvironment,
                query.IsDevelopmentEnvironment,
                webhookUrl);
        }

        return new PaymentSettingsDto(
            settings.PaymobCardEnabled,
            settings.PublicKey,
            !string.IsNullOrEmpty(settings.SecretKeyEncrypted),
            !string.IsNullOrEmpty(settings.HmacSecretEncrypted),
            settings.CardIntegrationId,
            settings.UseFakeGateway && query.IsDevelopmentEnvironment,
            query.IsDevelopmentEnvironment,
            webhookUrl);
    }
}
