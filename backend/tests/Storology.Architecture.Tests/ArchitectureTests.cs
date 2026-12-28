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
using NetArchTest.Rules;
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
