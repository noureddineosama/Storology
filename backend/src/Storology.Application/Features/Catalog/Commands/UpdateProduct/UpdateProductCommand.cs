using FluentValidation;
using Storology.Application.Features.Catalog.Commands.CreateProduct;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Application.Features.Catalog.Commands.UpdateProduct;

public sealed record UpdateProductCommand(
    Guid StoreId,
    Guid ProductId,
    string Name,
    string Category,
    string? Description,
    string? PrimaryImageUrl,
    IReadOnlyList<string>? GalleryUrls,
    bool IsPublished,
    bool IsFeatured,
    IReadOnlyList<ProductVariantInput> Variants);

public sealed record DeleteProductCommand(Guid StoreId, Guid ProductId);

public sealed class UpdateProductValidator : AbstractValidator<UpdateProductCommand>
{
    public UpdateProductValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MinimumLength(2).MaximumLength(200);
        RuleFor(x => x.Variants).NotEmpty();
        RuleForEach(x => x.Variants).ChildRules(v =>
        {
            v.RuleFor(i => i.Sku).NotEmpty().MaximumLength(80);
            v.RuleFor(i => i.PricePiasters).GreaterThan(0);
            v.RuleFor(i => i.StockOnHand).GreaterThanOrEqualTo(0);
        });
    }
}

public sealed class UpdateProductHandler(
    IStoreRepository stores,
    IProductRepository products,
    ICatalogCacheInvalidator cacheInvalidator,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<ProductDetailDto>> Handle(UpdateProductCommand cmd, CancellationToken ct)
    {
        var store = await stores.GetByIdAsync(cmd.StoreId, ct);
        if (store is null)
        {
            return Error.NotFound("store.not_found", "ط§ظ„ظ…طھط¬ط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯.");
        }

        var product = await products.GetByIdWithVariantsAsync(cmd.StoreId, cmd.ProductId, ct);
        if (product is null)
        {
            return Error.NotFound("product.not_found", "ط§ظ„ظ…ظ†طھط¬ ط؛ظٹط± ظ…ظˆط¬ظˆط¯.");
        }

        var detailResult = product.UpdateDetails(
            cmd.Name, cmd.Category, cmd.Description, cmd.PrimaryImageUrl,
            cmd.GalleryUrls, cmd.IsPublished, cmd.IsFeatured, clock.UtcNow);
        if (detailResult.IsFailure)
        {
            return detailResult.Error;
        }

        foreach (var vInput in cmd.Variants)
        {
            var sku = vInput.Sku.Trim().ToUpperInvariant();
            if (await products.SkuExistsAsync(cmd.StoreId, sku, vInput.VariantId, ct))
            {
                return Error.Conflict("catalog.sku_exists", $"ط±ظ…ط² SKU ({sku}) ظ…ط³طھط®ط¯ظ… ط¨ط§ظ„ظپط¹ظ„.");
            }

            var existingVariant = vInput.VariantId.HasValue
                ? product.Variants.FirstOrDefault(v => v.Id == vInput.VariantId.Value)
                : null;

            if (existingVariant is not null)
            {
                var ur = existingVariant.Update(sku, vInput.Size, vInput.Color, vInput.PricePiasters, vInput.StockOnHand, vInput.WeightGrams);
                if (ur.IsFailure)
                {
                    return ur.Error;
                }
            }
            else
            {
                var ar = product.AddVariant(sku, vInput.Size, vInput.Color, vInput.PricePiasters, vInput.StockOnHand, vInput.WeightGrams);
                if (ar.IsFailure)
                {
                    return ar.Error;
                }
            }
        }

        await uow.CommitAsync(ct);
        await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);
        return CreateProductHandler.ToDetailDto(product);
    }
}

public sealed class DeleteProductHandler(
    IStoreRepository stores,
    IProductRepository products,
    ICatalogCacheInvalidator cacheInvalidator,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result> Handle(DeleteProductCommand cmd, CancellationToken ct)
    {
        var store = await stores.GetByIdAsync(cmd.StoreId, ct);
        if (store is null)
        {
            return Result.Failure(Error.NotFound("store.not_found", "ط§ظ„ظ…طھط¬ط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯."));
        }

        var product = await products.GetByIdWithVariantsAsync(cmd.StoreId, cmd.ProductId, ct);
        if (product is null)
        {
            return Result.Failure(Error.NotFound("product.not_found", "ط§ظ„ظ…ظ†طھط¬ ط؛ظٹط± ظ…ظˆط¬ظˆط¯."));
        }

        product.SoftDelete(clock.UtcNow);
        await uow.CommitAsync(ct);
        await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);
        return Result.Success();
    }
}
