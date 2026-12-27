using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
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
    private readonly string? _externalConnectionString = Environment.GetEnvironmentVariable("STOROLOGY_TEST_CONNECTION");
    private PostgreSqlContainer? _postgres;

    public RecordingEmailSender EmailSender { get; } = new();

    public string ConnectionString => _externalConnectionString
        ?? _postgres?.GetConnectionString()
        ?? throw new InvalidOperationException("Database connection not initialized.");

    public async ValueTask InitializeAsync()
    {
        if (string.IsNullOrWhiteSpace(_externalConnectionString))
        {
            _postgres = new PostgreSqlBuilder("postgres:17-alpine")
                .WithDatabase("storology_test")
                .WithUsername("storology")
                .WithPassword("storology_test_pwd")
                .Build();
            await _postgres.StartAsync();
        }
        else
        {
            await using var conn = new NpgsqlConnection(_externalConnectionString);
            await conn.OpenAsync();
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "DROP SCHEMA IF EXISTS wolverine CASCADE; DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;";
            await cmd.ExecuteNonQueryAsync();
        }

        // Ensure WebApplication.CreateBuilder(args) reads the test DB before ConfigureAppConfiguration runs
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", ConnectionString);
        Environment.SetEnvironmentVariable("ConnectionStrings__Redis", "");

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
                ["ConnectionStrings:DefaultConnection"] = ConnectionString,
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
        if (_postgres is not null)
        {
            await _postgres.DisposeAsync();
        }
    }
}
