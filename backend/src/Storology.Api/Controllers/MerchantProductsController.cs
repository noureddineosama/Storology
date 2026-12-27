using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Api.Common;
using Storology.Api.Contracts;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Catalog.Commands.CreateProduct;
using Storology.Application.Features.Catalog.Commands.UpdateProduct;
using Storology.Application.Features.Catalog.Dtos;
using Storology.Application.Features.Catalog.Queries.ListMerchantProducts;
using Storology.Domain.Common;
using Wolverine;

namespace Storology.Api.Controllers;

[Authorize(Policy = SecurityPolicies.RequireStoreOwner)]
[EnableRateLimiting(SecurityPolicies.MerchantApiRateLimit)]
[Route("api/merchant")]
public sealed class MerchantProductsController(
    IMessageBus bus,
    IStoreRepository stores,
    IFileStorageService fileStorage) : ApiControllerBase
{
    [HttpGet("products")]
    public async Task<IActionResult> ListProducts(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] string? sort,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        return ToActionResult(await bus.InvokeAsync<Result<MerchantProductsOverviewDto>>(
            new ListMerchantProductsQuery(storeId.Value, search, status, sort, page, pageSize), ct));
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
    [EnableRateLimiting(SecurityPolicies.UploadRateLimit)]
    public async Task<IActionResult> UploadImage(IFormFile file, CancellationToken ct)
    {
        var storeId = await ResolveMerchantStoreIdAsync(stores, ct);
        if (!storeId.HasValue) return StoreNotFoundProblem();

        await using var stream = file.OpenReadStream();
        var saved = await fileStorage.SaveImageAsync(storeId.Value, stream, file.FileName, file.ContentType, file.Length, ct);
        return saved.IsSuccess ? Ok(new { url = saved.Value }) : ToProblemResult(saved.Error);
    }
}
