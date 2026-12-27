using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Storology.Application.Features.Checkout.Commands.PlaceCheckoutOrder;
using Storology.Application.Features.Checkout.Dtos;
using Storology.Application.Features.Checkout.Queries.GetStorefrontCatalog;
using Storology.Application.Features.Payments.Commands.InitiatePayment;
using Storology.Application.Features.Payments.Dtos;
using Storology.Application.Features.Shipping.Commands.AdvanceShipment;
using Storology.Application.Features.Shipping.Dtos;
using Storology.Domain.Common;
using Storology.Infrastructure.Options;
using Wolverine;

namespace Storology.Api.Controllers;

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

[Route("api/storefront/{slug}")]
public sealed class StorefrontController(IMessageBus bus, IOptions<UrlOptions> urls) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetCatalog(string slug, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<StorefrontCatalogDto>>(new GetStorefrontCatalogQuery(slug), ct));

    [HttpGet("products/{productSlug}")]
    public async Task<IActionResult> GetProduct(string slug, string productSlug, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<StorefrontProductPageDto>>(
            new GetStorefrontProductQuery(slug, productSlug), ct));

    [HttpPost("checkout")]
    [EnableRateLimiting(DependencyInjection.CheckoutRateLimitPolicy)]
    public async Task<IActionResult> Checkout(string slug, [FromBody] CheckoutRequest req, CancellationToken ct)
    {
        var idempotencyKey = Request.Headers["Idempotency-Key"].ToString();
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return ToProblemResult(Error.Validation("idempotency.required", "يجب إرسال رأس Idempotency-Key."));
        }

        var cmd = new PlaceCheckoutOrderCommand(
            slug, idempotencyKey, req.Items, req.CustomerName, req.CustomerPhone,
            req.CustomerAltPhone, req.CustomerEmail, req.Governorate, req.Area,
            req.Street, req.Building, req.Floor, req.Apartment, req.DeliveryNotes);

        return ToActionResult(await bus.InvokeAsync<Result<PlaceCheckoutOrderResult>>(cmd, ct), StatusCodes.Status201Created);
    }

    [HttpPost("orders/{orderId:guid}/pay")]
    [EnableRateLimiting(DependencyInjection.CheckoutRateLimitPolicy)]
    public async Task<IActionResult> InitiatePayment(string slug, Guid orderId, CancellationToken ct)
    {
        var idempotencyKey = Request.Headers["Idempotency-Key"].ToString();
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return ToProblemResult(Error.Validation("idempotency.required", "يجب إرسال رأس Idempotency-Key."));
        }

        var cmd = new InitiatePaymentCommand(
            slug, orderId, idempotencyKey, urls.Value.StorefrontBaseUrl, urls.Value.PublicApiBaseUrl);

        return ToActionResult(await bus.InvokeAsync<Result<InitiatePaymentResult>>(cmd, ct));
    }

    [HttpGet("orders/{orderId:guid}/status")]
    public async Task<IActionResult> GetOrderStatus(string slug, Guid orderId, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<StorefrontOrderStatusDto>>(
            new GetStorefrontOrderStatusQuery(slug, orderId), ct));

    [HttpPost("track/lookup")]
    [EnableRateLimiting(DependencyInjection.TrackingRateLimitPolicy)]
    public async Task<IActionResult> LookupTracking(string slug, [FromBody] TrackingLookupRequest req, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<TrackingLookupResult>>(
            new LookupTrackingCommand(slug, req.Code, req.Phone), ct));

    [HttpGet("track/{trackingToken}")]
    [EnableRateLimiting(DependencyInjection.TrackingRateLimitPolicy)]
    public async Task<IActionResult> GetPublicTracking(string slug, string trackingToken, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<PublicTrackingDto>>(
            new GetPublicTrackingQuery(slug, trackingToken), ct));
}
