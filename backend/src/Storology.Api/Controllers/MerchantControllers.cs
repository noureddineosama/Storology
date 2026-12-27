using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Storology.Application.Features.Catalog.Commands.CreateProduct;
using Storology.Application.Features.Catalog.Commands.UpdateProduct;
using Storology.Application.Features.Catalog.Dtos;
using Storology.Application.Features.Catalog.Queries.ListMerchantProducts;
using Storology.Application.Features.Orders.Commands.PrepareOrder;
using Storology.Application.Features.Orders.Dtos;
using Storology.Application.Features.Payments.Commands.UpdatePaymentSettings;
using Storology.Application.Features.Payments.Dtos;
using Storology.Application.Features.Stores.Commands.UpsertStore;
using Storology.Application.Features.Stores.Dtos;
using Storology.Application.Features.Stores.Queries.GetMerchantStore;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Application.Features.Wallet.Queries.GetMerchantWallet;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Common;
using Storology.Infrastructure.Options;
using Wolverine;

namespace Storology.Api.Controllers;

public sealed record UpsertStoreRequest(
    string Name,
    string Slug,
    string Category,
    string? Tagline,
    string? Description,
    string? LogoUrl,
    string? CoverUrl,
    string OwnerName,
    string ContactEmail,
    string ContactPhone,
    string? WhatsApp,
    string Governorate,
    string? PickupAddress,
    long FlatShippingFeePiasters,
    string DeliveryEta,
    string? ReturnPolicy,
    string? PrivacyPolicy);

public sealed record CreateProductRequest(
    string Name,
    string? Slug,
    string Category,
    string? Description,
    string? PrimaryImageUrl,
    IReadOnlyList<string>? GalleryUrls,
    bool IsPublished,
    bool IsFeatured,
    IReadOnlyList<ProductVariantInput> Variants);

public sealed record UpdatePaymentSettingsRequest(
    bool PaymobCardEnabled,
    string? PublicKey,
    string? SecretKey,
    string? HmacSecret,
    string? CardIntegrationId,
    bool UseFakeGateway);

[Authorize]
[Route("api/merchant/store")]
public sealed class MerchantStoreController(IMessageBus bus, IHostEnvironment env) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetStore(CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<StoreDto?>>(new GetMerchantStoreQuery(User.GetRequiredMerchantId()), ct));

    [HttpPut]
    public async Task<IActionResult> UpsertStore([FromBody] UpsertStoreRequest req, CancellationToken ct)
    {
        var cmd = new UpsertStoreCommand(
            User.GetRequiredMerchantId(), req.Name, req.Slug, req.Category, req.Tagline, req.Description,
            req.LogoUrl, req.CoverUrl, req.OwnerName, req.ContactEmail, req.ContactPhone,
            req.WhatsApp, req.Governorate, req.PickupAddress, req.FlatShippingFeePiasters,
            req.DeliveryEta, req.ReturnPolicy, req.PrivacyPolicy, env.IsDevelopment());

        return ToActionResult(await bus.InvokeAsync<Result<StoreDto>>(cmd, ct));
    }

    [HttpGet("check-slug")]
    public async Task<IActionResult> CheckSlug([FromQuery] string slug, [FromQuery] string? storeName, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<CheckStoreSlugResult>>(
            new CheckStoreSlugQuery(User.GetRequiredMerchantId(), slug, storeName), ct));
}

[Authorize]
[Route("api/merchant")]
public sealed class MerchantProductsController(
    IMessageBus bus,
    IStoreRepository stores,
    IFileStorageService fileStorage) : ApiControllerBase
{
    [HttpGet("products")]
    public async Task<IActionResult> ListProducts([FromQuery] string? search, [FromQuery] string? status, [FromQuery] string? sort, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantProductsOverviewDto>>(
            new ListMerchantProductsQuery(storeId.Value, search, status, sort), ct));
    }

    [HttpGet("products/{productId:guid}")]
    public async Task<IActionResult> GetProduct(Guid productId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<ProductDetailDto>>(
            new GetMerchantProductQuery(storeId.Value, productId), ct));
    }

    [HttpPost("products")]
    public async Task<IActionResult> CreateProduct([FromBody] CreateProductRequest req, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        var cmd = new CreateProductCommand(
            storeId.Value, req.Name, req.Slug, req.Category, req.Description,
            req.PrimaryImageUrl, req.GalleryUrls, req.IsPublished, req.IsFeatured, req.Variants);
        return ToActionResult(await bus.InvokeAsync<Result<ProductDetailDto>>(cmd, ct), StatusCodes.Status201Created);
    }

    [HttpPut("products/{productId:guid}")]
    public async Task<IActionResult> UpdateProduct(Guid productId, [FromBody] CreateProductRequest req, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        var cmd = new UpdateProductCommand(
            storeId.Value, productId, req.Name, req.Category, req.Description,
            req.PrimaryImageUrl, req.GalleryUrls, req.IsPublished, req.IsFeatured, req.Variants);
        return ToActionResult(await bus.InvokeAsync<Result<ProductDetailDto>>(cmd, ct));
    }

    [HttpDelete("products/{productId:guid}")]
    public async Task<IActionResult> DeleteProduct(Guid productId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result>(new DeleteProductCommand(storeId.Value, productId), ct), StatusCodes.Status204NoContent);
    }

    [HttpPost("uploads/images")]
    public async Task<IActionResult> UploadImage(IFormFile file, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        await using var stream = file.OpenReadStream();
        var saved = await fileStorage.SaveImageAsync(storeId.Value, stream, file.FileName, file.ContentType, file.Length, ct);
        return saved.IsSuccess ? Ok(new { url = saved.Value }) : ToProblemResult(saved.Error);
    }
}

[Authorize]
[Route("api/merchant/payments")]
public sealed class MerchantPaymentsController(
    IMessageBus bus,
    IStoreRepository stores,
    IOptions<UrlOptions> urls,
    IHostEnvironment env) : ApiControllerBase
{
    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<PaymentSettingsDto>>(
            new GetPaymentSettingsQuery(storeId.Value, urls.Value.PublicApiBaseUrl, env.IsDevelopment()), ct));
    }

    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdatePaymentSettingsRequest req, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        var cmd = new UpdatePaymentSettingsCommand(
            storeId.Value, req.PaymobCardEnabled, req.PublicKey, req.SecretKey,
            req.HmacSecret, req.CardIntegrationId, req.UseFakeGateway, env.IsDevelopment());
        return ToActionResult(await bus.InvokeAsync<Result<PaymentSettingsDto>>(cmd, ct));
    }
}

[Authorize]
[Route("api/merchant")]
public sealed class MerchantOrdersController(IMessageBus bus, IStoreRepository stores) : ApiControllerBase
{
    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantDashboardDto>>(new GetMerchantDashboardQuery(storeId.Value), ct));
    }

    [HttpGet("orders")]
    public async Task<IActionResult> ListOrders([FromQuery] string? status, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<IReadOnlyList<MerchantOrderSummaryDto>>>(
            new ListMerchantOrdersQuery(storeId.Value, status), ct));
    }

    [HttpGet("orders/{orderId:guid}")]
    public async Task<IActionResult> GetOrderDetail(Guid orderId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantOrderDetailDto>>(
            new GetMerchantOrderDetailQuery(storeId.Value, orderId), ct));
    }

    [HttpPost("orders/{orderId:guid}/prepare")]
    public async Task<IActionResult> PrepareOrder(Guid orderId, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result>(new PrepareOrderCommand(storeId.Value, orderId), ct));
    }

    [HttpGet("wallet")]
    public async Task<IActionResult> GetWallet(CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantWalletDto>>(new GetMerchantWalletQuery(storeId.Value), ct));
    }
}
