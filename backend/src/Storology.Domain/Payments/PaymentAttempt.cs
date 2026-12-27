using Storology.Domain.Common;
using Storology.Domain.Payments.Enums;

namespace Storology.Domain.Payments;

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

    public void MarkSucceeded(string externalTransactionId, DateTimeOffset nowUtc)
    {
        Status = PaymentAttemptStatus.Succeeded;
        ExternalTransactionId = externalTransactionId;
        FailureReason = null;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkFailed(string? externalTransactionId, string? reason, DateTimeOffset nowUtc)
    {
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
