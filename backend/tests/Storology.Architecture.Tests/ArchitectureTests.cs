using NetArchTest.Rules;
using Storology.Api;
using Storology.Application;
using Storology.Common;
using Storology.Domain.Entities;
using Storology.Infrastructure;
using Xunit;

namespace Storology.Architecture.Tests;

public sealed class CleanArchitectureDependencyTests
{
    [Fact]
    public void Domain_ShouldOnlyDependOnCommon()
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

    [Fact]
    public void Common_ShouldNotDependOnAnyDomainOrOuterLayer()
    {
        var result = Types.InAssembly(typeof(Result).Assembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Storology.Domain",
                "Storology.Application",
                "Storology.Infrastructure",
                "Storology.Api")
            .GetResult();

        Assert.True(result.IsSuccessful,
            $"Common layer violated dependency rules: {string.Join(", ", result.FailingTypeNames ?? [])}");
    }
}
