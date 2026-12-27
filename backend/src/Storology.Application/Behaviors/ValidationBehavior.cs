using FluentValidation;
using Storology.Common;

namespace Storology.Application.Behaviors;

public sealed class ValidationBehavior
{
    public static async Task<Result> ValidateAsync<TRequest>(
        TRequest request,
        IEnumerable<IValidator<TRequest>> validators,
        CancellationToken ct = default)
    {
        var list = validators.ToList();
        if (list.Count == 0)
        {
            return Result.Success();
        }

        var context = new ValidationContext<TRequest>(request);
        var results = await Task.WhenAll(list.Select(v => v.ValidateAsync(context, ct)));
        var failures = results.SelectMany(r => r.Errors).Where(f => f is not null).ToList();

        if (failures.Count == 0)
        {
            return Result.Success();
        }

        var dict = failures
            .GroupBy(f => f.PropertyName)
            .ToDictionary(g => g.Key, g => g.Select(f => f.ErrorMessage).ToArray());

        return Result.Failure(Error.Validation("validation.failed", failures[0].ErrorMessage, dict));
    }
}
