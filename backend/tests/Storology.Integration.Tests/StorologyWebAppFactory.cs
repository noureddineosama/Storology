using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Storology.Application.Ports;
using Testcontainers.PostgreSql;
using Xunit;

namespace Storology.Integration.Tests;

public sealed class RecordingEmailSender : IEmailSender
{
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, string> _codes = new(StringComparer.OrdinalIgnoreCase);

    public Task SendVerificationCodeAsync(string toEmail, string merchantName, string sixDigitCode, CancellationToken ct = default)
    {
        _codes[toEmail] = sixDigitCode;
        return Task.CompletedTask;
    }

    public string? GetLastCode(string email) => _codes.TryGetValue(email, out var code) ? code : null;
}

public sealed class StorologyWebAppFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:17-alpine")
        .WithDatabase("storology_test")
        .WithUsername("storology")
        .WithPassword("storology_test_pwd")
        .Build();

    public RecordingEmailSender EmailSender { get; } = new();

    public string ConnectionString => _postgres.GetConnectionString();

    public async ValueTask InitializeAsync()
    {
        await _postgres.StartAsync();
        // Force server startup so migrations + seed run once
        _ = CreateClient();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = _postgres.GetConnectionString(),
                ["ConnectionStrings:Redis"] = "",
                ["Security:TrackingTokenSecret"] = "test-tracking-secret-key-at-least-32-characters-long!",
                ["Security:FakeGatewayHmacSecret"] = "test-fake-gateway-hmac-secret-key-storology!"
            });
        });

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(EmailSender);
        });
    }

    public new async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await _postgres.DisposeAsync();
    }
}
