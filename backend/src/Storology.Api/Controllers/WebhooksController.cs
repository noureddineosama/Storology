using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Api.Common;
using Storology.Api.Security;
using Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;
using Storology.Application.Features.Payments.Dtos;
using Storology.Domain.Common;
using Wolverine;

namespace Storology.Api.Controllers;

[Route("api/webhooks")]
public sealed class WebhooksController(IMessageBus bus) : ApiControllerBase
{
    [HttpPost("{provider}")]
    [EnableRateLimiting(SecurityPolicies.WebhookRateLimit)]
    public async Task<IActionResult> ReceiveCallback(string provider, CancellationToken ct)
    {
        using var reader = new StreamReader(Request.Body);
        var rawBody = await reader.ReadToEndAsync(ct);

        var signature = Request.Query["hmac"].FirstOrDefault()
            ?? Request.Headers["X-Storology-Signature"].FirstOrDefault();

        return ToActionResult(await bus.InvokeAsync<Result<ProcessPaymentCallbackResult>>(
            new ProcessPaymentCallbackCommand(provider, rawBody, signature), ct));
    }
}
