namespace Storology.Application.Common.Constants;

public static class ApplicationConstants
{
    public const long SeedWalletBalancePiasters = 10_000; // 100.00 EGP
    public const int OtpExpiryMinutes = 15;
    public const int SlowRequestThresholdMs = 500;

    public static readonly TimeSpan StockReservationTtl = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan IdempotencyTtl = TimeSpan.FromHours(24);
    public static readonly TimeSpan TrackingTokenTtl = TimeSpan.FromHours(24);

    public static class IdempotencyScopes
    {
        public const string Checkout = "Checkout";
        public const string PaymentAttempt = "PaymentAttempt";
    }
}
