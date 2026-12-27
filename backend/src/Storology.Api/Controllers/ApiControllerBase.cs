using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ApplicationModels;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Api.Controllers;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected IActionResult ToActionResult(Result result, int successStatusCode = StatusCodes.Status200OK) =>
        result.IsSuccess ? StatusCode(successStatusCode) : ToProblemResult(result.Error);

    protected IActionResult ToActionResult<T>(Result<T> result, int successStatusCode = StatusCodes.Status200OK) =>
        result.IsSuccess
            ? StatusCode(successStatusCode, result.Value)
            : ToProblemResult(result.Error);

    protected IActionResult ToProblemResult(Error error)
    {
        var status = error.Type switch
        {
            ErrorType.Validation => StatusCodes.Status400BadRequest,
            ErrorType.NotFound => StatusCodes.Status404NotFound,
            ErrorType.Conflict => StatusCodes.Status409Conflict,
            ErrorType.Unauthorized => StatusCodes.Status401Unauthorized,
            ErrorType.Forbidden => StatusCodes.Status403Forbidden,
            _ => StatusCodes.Status500InternalServerError
        };

        var problem = new ProblemDetails
        {
            Title = error.Code,
            Detail = error.Message,
            Status = status,
            Type = $"https://storology.local/errors/{error.Code}"
        };
        problem.Extensions["errorCode"] = error.Code;
        if (error.ValidationErrors is not null)
        {
            problem.Extensions["errors"] = error.ValidationErrors;
        }

        return new ObjectResult(problem) { StatusCode = status };
    }

    protected async Task<Guid?> ResolveMerchantStoreIdAsync(IStoreRepository stores, CancellationToken ct)
    {
        var merchantId = User.GetRequiredMerchantId();
        var store = await stores.GetByMerchantIdAsync(merchantId, ct);
        return store?.Id;
    }

    protected IActionResult StoreNotFoundProblem() =>
        ToProblemResult(Error.NotFound("store.not_found", "ط£ظ†ط´ط¦ ظ…طھط¬ط±ظƒ ط£ظˆظ„ظ‹ط§."));
}

[AttributeUsage(AttributeTargets.Class)]
public sealed class DevelopmentOnlyAttribute : Attribute;

/// <summary>
/// Removes controllers decorated with [DevelopmentOnly] from routing completely outside Development.
/// </summary>
public sealed class DevelopmentOnlyControllerConvention(bool isDevelopment) : IApplicationModelConvention
{
    public void Apply(ApplicationModel application)
    {
        if (isDevelopment)
        {
            return;
        }

        var toRemove = application.Controllers
            .Where(c => c.Attributes.OfType<DevelopmentOnlyAttribute>().Any())
            .ToList();

        foreach (var controller in toRemove)
        {
            application.Controllers.Remove(controller);
        }
    }
}
