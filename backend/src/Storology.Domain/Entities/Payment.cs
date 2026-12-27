using Storology.Domain.Enums;
using Storology.Domain.Primitives;

namespace Storology.Domain.Entities;

public sealed class PaymentAttempt : AggregateRoot
{
    public Guid StoreId { get; private set; }
    public Guid OrderId { get; private set; }
    public string Provider { get; private set; } = string.Empty;
    public PaymentAttemptStatus Status { get; private set; }
    public long AmountPiasters { get; private set; }
    public string Currency { get; private set; } = "EGP";
    public string? ExternalIntentionId { get; private set; }
    public string? ExternalTransactionId { get; private set; }
    public string? CheckoutUrl { get; private set; }
    public string? FailureReason { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint Version { get; private set; }

    private PaymentAttempt() { }

    public static PaymentAttempt Create(
        Guid storeId,
        Guid orderId,
        string provider,
        long amountPiasters,
        string currency,
        DateTimeOffset nowUtc)
    {
        return new PaymentAttempt
        {
            StoreId = storeId,
            OrderId = orderId,
            Provider = provider,
            Status = PaymentAttemptStatus.Pending,
            AmountPiasters = amountPiasters,
            Currency = currency,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc
        };
    }

    public void AttachGatewaySession(string externalIntentionId, string checkoutUrl, DateTimeOffset nowUtc)
    {
        ExternalIntentionId = externalIntentionId;
        CheckoutUrl = checkoutUrl;
        UpdatedAtUtc = nowUtc;
    }

    /// <summary>
    /// Marks attempt as Succeeded. Allowed even if previously marked Failed (late verified callback).
    /// </summary>
    public void MarkSucceeded(string externalTransactionId, DateTimeOffset nowUtc)
    {
        Status = PaymentAttemptStatus.Succeeded;
        ExternalTransactionId = externalTransactionId;
        FailureReason = null;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkFailed(string? externalTransactionId, string? reason, DateTimeOffset nowUtc)
    {
        // A succeeded attempt never reverts to failed
        if (Status == PaymentAttemptStatus.Succeeded)
        {
            return;
        }

        Status = PaymentAttemptStatus.Failed;
        if (!string.IsNullOrWhiteSpace(externalTransactionId))
        {
            ExternalTransactionId = externalTransactionId;
        }

        FailureReason = reason;
        UpdatedAtUtc = nowUtc;
    }
}

public sealed class PaymentCallback : Entity
{
    public Guid StoreId { get; private set; }
    public Guid? PaymentAttemptId { get; private set; }
    public string Provider { get; private set; } = string.Empty;
    public string ExternalTransactionId { get; private set; } = string.Empty;
    public bool IsPending { get; private set; }
    public bool IsSuccess { get; private set; }
    public string PayloadSha256 { get; private set; } = string.Empty;
    public bool HmacValid { get; private set; }
    public bool Processed { get; private set; }
    public string RawPayloadJson { get; private set; } = string.Empty;
    public DateTimeOffset ReceivedAtUtc { get; private set; }

    private PaymentCallback() { }

    public static PaymentCallback CreateVerified(
        Guid storeId,
        Guid paymentAttemptId,
        string provider,
        string externalTransactionId,
        bool isPending,
        bool isSuccess,
        string payloadSha256,
        string rawPayloadJson,
        DateTimeOffset nowUtc)
    {
        return new PaymentCallback
        {
            StoreId = storeId,
            PaymentAttemptId = paymentAttemptId,
            Provider = provider,
            ExternalTransactionId = externalTransactionId,
            IsPending = isPending,
            IsSuccess = isSuccess,
            PayloadSha256 = payloadSha256,
            HmacValid = true,
            Processed = false,
            RawPayloadJson = rawPayloadJson,
            ReceivedAtUtc = nowUtc
        };
    }

    public void MarkProcessed() => Processed = true;
}
