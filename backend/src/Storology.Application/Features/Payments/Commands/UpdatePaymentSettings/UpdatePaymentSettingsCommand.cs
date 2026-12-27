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
    bool IsDevelopmentEnvironment);

public sealed record GetPaymentSettingsQuery(Guid StoreId, string PublicApiBaseUrl, bool IsDevelopmentEnvironment);

public sealed class UpdatePaymentSettingsHandler(
    IStorePaymentSettingsRepository repo,
    ISecretProtector secretProtector,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<PaymentSettingsDto>> Handle(UpdatePaymentSettingsCommand cmd, CancellationToken ct)
    {
        var allowFake = cmd.IsDevelopmentEnvironment && cmd.UseFakeGateway;
        var encryptedSecret = string.IsNullOrWhiteSpace(cmd.SecretKey) ? null : secretProtector.Protect(cmd.SecretKey.Trim());
        var encryptedHmac = string.IsNullOrWhiteSpace(cmd.HmacSecret) ? null : secretProtector.Protect(cmd.HmacSecret.Trim());

        var settings = await repo.GetByStoreIdAsync(cmd.StoreId, ct);
        if (settings is null)
        {
            settings = StorePaymentSettings.CreateDefault(cmd.StoreId, allowFake, clock.UtcNow);
            settings.Update(cmd.PaymobCardEnabled, cmd.PublicKey, encryptedSecret, encryptedHmac, cmd.CardIntegrationId, allowFake, clock.UtcNow);
            repo.Add(settings);
        }
        else
        {
            settings.Update(cmd.PaymobCardEnabled, cmd.PublicKey, encryptedSecret, encryptedHmac, cmd.CardIntegrationId, allowFake, clock.UtcNow);
        }

        await uow.CommitAsync(ct);

        return new PaymentSettingsDto(
            settings.PaymobCardEnabled,
            settings.PublicKey,
            !string.IsNullOrEmpty(settings.SecretKeyEncrypted),
            !string.IsNullOrEmpty(settings.HmacSecretEncrypted),
            settings.CardIntegrationId,
            settings.UseFakeGateway,
            cmd.IsDevelopmentEnvironment,
            string.Empty);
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
