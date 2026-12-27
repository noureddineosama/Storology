using Storology.Application.Features.Checkout.Dtos;

namespace Storology.Api.Contracts;

public sealed record CheckoutRequest(
    IReadOnlyList<CheckoutItemInput> Items,
    string CustomerName,
    string CustomerPhone,
    string? CustomerAltPhone,
    string? CustomerEmail,
    string Governorate,
    string Area,
    string Street,
    string? Building,
    string? Floor,
    string? Apartment,
    string? DeliveryNotes);

public sealed record TrackingLookupRequest(string Code, string Phone);

public sealed record FakePaymentCompleteRequest(
    Guid PaymentAttemptId,
    string Outcome,
    string? ExternalTransactionId = null);
