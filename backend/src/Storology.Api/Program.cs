using Storology.Api;
using Storology.Api.Extensions;
using Storology.Application;
using Storology.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Host
    .UseValidatedDiContainer()
    .UseStorologyLogging()
    .UseStorologyMessaging(builder.Configuration);

builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddApi(builder.Configuration, builder.Environment);

var app = builder.Build();

await app.InitializeDatabaseInDevelopmentAsync();

app.UseStorologyPipeline();
app.MapStorologyEndpoints();

await app.RunAsync();

public partial class Program;
