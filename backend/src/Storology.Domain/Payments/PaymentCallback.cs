using Storology.Domain.Common;

namespace Storology.Domain.Payments;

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
