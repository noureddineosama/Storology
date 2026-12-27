namespace Storology.Application.Features.Payments.Commands.UpdatePaymentSettings;

public sealed record PaymentSettingsDto(
    bool PaymobCardEnabled,
    string? PublicKey,
    bool HasSecretKey,
    bool HasHmacSecret,
    string? CardIntegrationId,
    bool UseFakeGateway,
    bool FakeGatewayAllowed,
    string WebhookUrl);
