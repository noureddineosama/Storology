using NetArchTest.Rules;
using Storology.Domain.Entities;
using Xunit;

namespace Storology.Architecture.Tests;

public sealed class CleanArchitectureDependencyTests
{
    [Fact]
    public void Domain_ShouldHaveZeroDependenciesOnOuterLayersOrFrameworks()
    {
        var result = Types.InAssembly(typeof(Order).Assembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Storology.Application",
                "Storology.Infrastructure",
                "Storology.Api",
                "Microsoft.EntityFrameworkCore",
                "Microsoft.AspNetCore",
                "Wolverine",
                "Npgsql",
                "System.Net.Http")
            .GetResult();

        Assert.True(result.IsSuccessful,
            $"Domain layer violated dependency rules: {string.Join(", ", result.FailingTypeNames ?? [])}");
    }

    [Fact]
    public void Application_ShouldNotDependOnInfrastructureApiEfCoreAspNetOrWolverine()
    {
        var result = Types.InAssembly(typeof(Storology.Application.DependencyInjection).Assembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Storology.Infrastructure",
                "Storology.Api",
                "Microsoft.EntityFrameworkCore",
                "Microsoft.AspNetCore",
                "Wolverine",
                "Npgsql",
                "System.Net.Http")
            .GetResult();

        Assert.True(result.IsSuccessful,
            $"Application layer violated dependency rules: {string.Join(", ", result.FailingTypeNames ?? [])}");
    }

    [Fact]
    public void Infrastructure_ShouldNotDependOnApi()
    {
        var result = Types.InAssembly(typeof(Storology.Infrastructure.DependencyInjection).Assembly)
            .ShouldNot()
            .HaveDependencyOn("Storology.Api")
            .GetResult();

        Assert.True(result.IsSuccessful,
            $"Infrastructure layer violated dependency rules: {string.Join(", ", result.FailingTypeNames ?? [])}");
    }
}
