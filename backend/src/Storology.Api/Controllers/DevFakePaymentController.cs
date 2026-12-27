using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Storology.Api.Common;
using Storology.Api.Contracts;
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Payments.Commands.ProcessPaymentCallback;
using Storology.Application.Features.Payments.Dtos;
using Storology.Domain.Common;
using Storology.Infrastructure.Payments;
using Wolverine;

namespace Storology.Api.Controllers;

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
