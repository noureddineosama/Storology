using Storology.Common;

namespace Storology.Application.Ports;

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

public interface IPaymentGateway
{
    string ProviderName { get; }
    Task<Result<PaymentGatewaySessionResult>> CreatePaymentSessionAsync(
        PaymentGatewaySessionRequest request,
        CancellationToken ct = default);

    Task<Result<PaymentCallbackVerificationResult>> VerifyCallbackAsync(
        Guid? storeIdHint,
        string rawBodyJson,
        string? signatureHeaderOrQuery,
        CancellationToken ct = default);

    Task<Result<PaymentInquiryResult>> InquireAttemptAsync(
        Guid storeId,
        Guid paymentAttemptId,
        string? externalTransactionId,
        CancellationToken ct = default);
}

public interface IPaymentGatewayResolver
{
    Task<IPaymentGateway> ResolveForStoreAsync(Guid storeId, CancellationToken ct = default);
    IPaymentGateway? ResolveByProviderName(string providerName);
}

public interface IShippingProvider
{
    string CarrierName { get; }
    Task<string> CreateTrackingNumberAsync(Guid storeId, Guid orderId, CancellationToken ct = default);
}

public interface IEmailSender
{
    Task SendVerificationCodeAsync(string toEmail, string merchantName, string sixDigitCode, CancellationToken ct = default);
}

public interface ISecretProtector
{
    string Protect(string plaintext);
    string Unprotect(string ciphertext);
}

public interface ITrackingTokenService
{
    string IssueToken(Guid storeId, Guid orderId, TimeSpan ttl);
    bool TryValidateToken(string token, out Guid storeId, out Guid orderId);
}

public interface ICatalogCacheInvalidator
{
    Task InvalidateStoreAsync(Guid storeId, string slug, CancellationToken ct = default);
}

public interface IRealtimeNotifier
{
    Task NotifyOrderPlacedAsync(Guid storeId, Guid orderId, string orderNumber, CancellationToken ct = default);
    Task NotifyPaymentStatusChangedAsync(Guid storeId, Guid orderId, string paymentStatus, string orderStatus, CancellationToken ct = default);
    Task NotifyShipmentStatusChangedAsync(Guid storeId, Guid orderId, Guid shipmentId, string shipmentStatus, string orderStatus, CancellationToken ct = default);
}

public interface IFileStorageService
{
    Task<Result<string>> SaveImageAsync(
        Guid storeId,
        Stream content,
        string fileName,
        string contentType,
        long length,
        CancellationToken ct = default);
}

public sealed record AuthenticatedMerchantInfo(Guid MerchantId, string Email, string FullName, bool EmailVerified);

public interface IIdentityAuthService
{
    Task<Result<Guid>> CreateUserAsync(string email, string password, CancellationToken ct = default);
    Task<Result<Guid>> ValidateCredentialsAsync(string email, string password, CancellationToken ct = default);
    Task SignInAsync(Guid merchantId, string email, string fullName, Guid? storeId, CancellationToken ct = default);
    Task RefreshStoreClaimAsync(Guid merchantId, Guid storeId, CancellationToken ct = default);
    Task SignOutAsync(CancellationToken ct = default);
    string HashOtp(string sixDigitCode);
    bool VerifyOtpHash(string sixDigitCode, string hash);
}
