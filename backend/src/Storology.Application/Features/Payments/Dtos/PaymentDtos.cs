namespace Storology.Application.Features.Payments.Dtos;

public sealed record PaymentSettingsDto(
    bool PaymobCardEnabled,
    string? PublicKey,
    bool HasSecretKey,
    bool HasHmacSecret,
    string? CardIntegrationId,
    bool UseFakeGateway,
    bool FakeGatewayAllowed,
    string WebhookUrl);

public sealed record InitiatePaymentResult(
    Guid PaymentAttemptId,
    string Provider,
    string CheckoutUrl,
    bool IsFakeGateway);

public sealed record ProcessPaymentCallbackResult(
    bool Accepted,
    bool Duplicate,
    bool IsPending,
    bool IsSuccess);
