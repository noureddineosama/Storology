using System.ComponentModel.DataAnnotations;

namespace Storology.Infrastructure.Options;

public sealed class EmailOptions
{
    public const string SectionName = "Email";

    [Required]
    public string SmtpHost { get; set; } = "localhost";

    [Range(1, 65535)]
    public int SmtpPort { get; set; } = 1025;

    [Required, EmailAddress]
    public string FromAddress { get; set; } = "noreply@storology.local";

    [Required]
    public string FromName { get; set; } = "Storology";

    public string? Username { get; set; }
    public string? Password { get; set; }
    public bool UseSsl { get; set; }
}

public sealed class SecurityOptions
{
    public const string SectionName = "Security";

    [Required, MinLength(32)]
    public string TrackingTokenSecret { get; set; } = string.Empty;

    public string FakeGatewayHmacSecret { get; set; } = string.Empty;
}

public sealed class UrlOptions
{
    public const string SectionName = "Urls";

    [Required]
    public string PublicApiBaseUrl { get; set; } = "http://127.0.0.1:7100";

    [Required]
    public string StorefrontBaseUrl { get; set; } = "http://127.0.0.1:7200";

    [Required]
    public string DashboardBaseUrl { get; set; } = "http://127.0.0.1:7300";
}

public sealed class PaymobOptions
{
    public const string SectionName = "Paymob";

    public string BaseUrl { get; set; } = "https://accept.paymob.com";
    public string? PublicKey { get; set; }
    public string? SecretKey { get; set; }
    public string? HmacSecret { get; set; }
    public string? CardIntegrationId { get; set; }
}
