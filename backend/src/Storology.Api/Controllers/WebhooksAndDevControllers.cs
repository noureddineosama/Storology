using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;
using Storology.Application.Features.Payments.Dtos;
using Storology.Application.Features.Shipping.Commands.AdvanceShipment;
using Storology.Application.Features.Shipping.Dtos;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Common;
using Storology.Infrastructure.Payments;
using Wolverine;

namespace Storology.Api.Controllers;

public sealed record FakePaymentCompleteRequest(
    Guid PaymentAttemptId,
    string Outcome,
    string? ExternalTransactionId = null);

[Route("api/webhooks")]
public sealed class WebhooksController(IMessageBus bus) : ApiControllerBase
{
    [HttpPost("{provider}")]
    [EnableRateLimiting(DependencyInjection.WebhookRateLimitPolicy)]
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

[DevelopmentOnly]
[Route("api/dev/fake-payment")]
public sealed class DevFakePaymentController(
    IMessageBus bus,
    IPaymentAttemptRepository attempts,
    FakePaymentGateway fakeGateway) : ApiControllerBase
{
    [HttpPost("complete")]
    public async Task<IActionResult> Complete([FromBody] FakePaymentCompleteRequest req, CancellationToken ct)
    {
        var attempt = await attempts.GetByIdAsync(req.PaymentAttemptId, ct);
        if (attempt is null)
        {
            return ToProblemResult(Error.NotFound("payment.attempt_not_found", "محاولة الدفع غير موجودة."));
        }

        var outcome = req.Outcome.Trim().ToLowerInvariant();
        var isPending = outcome == "pending";
        var isSuccess = outcome == "succeed";
        var txnId = string.IsNullOrWhiteSpace(req.ExternalTransactionId)
            ? $"fake_txn_{attempt.Id:N}"
            : req.ExternalTransactionId.Trim();

        var payload = new FakeCallbackPayload(
            attempt.Id,
            txnId,
            attempt.AmountPiasters,
            attempt.Currency,
            isPending,
            isSuccess,
            isSuccess || isPending ? null : "تم رفض البطاقة في وضع المحاكاة.");

        var rawJson = JsonSerializer.Serialize(payload);
        var hmac = fakeGateway.SignPayload(rawJson);

        return ToActionResult(await bus.InvokeAsync<Result<ProcessPaymentCallbackResult>>(
            new ProcessPaymentCallbackCommand(FakePaymentGateway.Name, rawJson, hmac), ct));
    }
}

[DevelopmentOnly]
[Authorize]
[Route("api/dev/shipping")]
public sealed class DevShippingController(IMessageBus bus, IStoreRepository stores) : ApiControllerBase
{
    [HttpGet("shipments")]
    public async Task<IActionResult> ListShipments(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<IReadOnlyList<StoreShipmentDto>>>(
            new ListStoreShipmentsQuery(storeId.Value), ct));
    }

    [HttpPost("{shipmentId:guid}/advance")]
    public async Task<IActionResult> Advance(Guid shipmentId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        var result = await bus.InvokeAsync<Result<string>>(new AdvanceShipmentCommand(storeId.Value, shipmentId), ct);
        return result.IsSuccess ? Ok(new { status = result.Value }) : ToProblemResult(result.Error);
    }
}
