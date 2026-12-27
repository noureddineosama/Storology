namespace Storology.Application.Common.Models;

public sealed record PaymentGatewaySessionRequest(
    Guid StoreId,
    Guid OrderId,
    Guid PaymentAttemptId,
    string OrderNumber,
    long AmountPiasters,
    string Currency,
    string CustomerName,
    string CustomerPhone,
    string CustomerEmail,
    string StoreSlug,
    string RedirectUrl,
    string NotificationUrl);

public sealed record PaymentGatewaySessionResult(
    string Provider,
    string ExternalIntentionId,
    string CheckoutUrl,
    bool IsFakeGateway);

public sealed record PaymentCallbackVerificationResult(
    bool SignatureValid,
    string Provider,
    Guid PaymentAttemptId,
    string ExternalTransactionId,
    long AmountPiasters,
    string Currency,
    string? IntegrationId,
    bool IsPending,
    bool IsSuccess,
    string? FailureReason);

public sealed record PaymentInquiryResult(
    bool Found,
    string? ExternalTransactionId,
    long AmountPiasters,
    string Currency,
    bool IsPending,
    bool IsSuccess,
    string? FailureReason);

public sealed record AuthenticatedMerchantInfo(Guid MerchantId, string Email, string FullName, bool EmailVerified);
