namespace Storology.Api.Security;

public sealed class RateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    public int GlobalPermitLimit { get; init; } = 300;
    public int AuthPermitLimit { get; init; } = 20;
    public int CheckoutPermitLimit { get; init; } = 30;
    public int TrackingPermitLimit { get; init; } = 30;
    public int WebhookTokenLimit { get; init; } = 120;
    public int WebhookTokensPerMinute { get; init; } = 60;
    public int MerchantApiPermitLimit { get; init; } = 120;
    public int UploadPermitLimit { get; init; } = 20;
    public int WindowSeconds { get; init; } = 60;
}
