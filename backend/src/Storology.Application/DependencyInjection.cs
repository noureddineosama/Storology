using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Storology.Application.Behaviors;

namespace Storology.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly, includeInternalTypes: true);
        services.AddScoped<IdempotencyBehavior>();
        services.AddScoped<TransactionBehavior>();
        return services;
    }
}
