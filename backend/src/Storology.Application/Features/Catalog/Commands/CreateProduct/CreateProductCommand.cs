using FluentValidation;
using Storology.Application.Ports;
using Storology.Common;
using Storology.Domain.Entities;

namespace Storology.Application.Features.Catalog.Commands.CreateProduct;

public sealed record ProductVariantInput(
    Guid? VariantId,
    string Sku,
    string? Size,
    string? Color,
    long PricePiasters,
    int StockOnHand,
    int WeightGrams);

public sealed record CreateProductCommand(
    Guid StoreId,
    string Name,
    string? Slug,
    string Category,
    string? Description,
    string? PrimaryImageUrl,
    IReadOnlyList<string>? GalleryUrls,
    bool IsPublished,
    bool IsFeatured,
    IReadOnlyList<ProductVariantInput> Variants);

public sealed record ProductVariantDto(
    Guid VariantId,
    string Sku,
    string? Size,
    string? Color,
    string DisplayLabel,
    long PricePiasters,
    int StockOnHand,
    int StockReserved,
    int AvailableStock,
    int WeightGrams);

public sealed record ProductDetailDto(
    Guid ProductId,
    Guid StoreId,
    string Name,
    string Slug,
    string Category,
    string? Description,
    string? PrimaryImageUrl,
    IReadOnlyList<string> GalleryUrls,
    bool IsPublished,
    bool IsFeatured,
    IReadOnlyList<ProductVariantDto> Variants);

public sealed class CreateProductValidator : AbstractValidator<CreateProductCommand>
{
    public CreateProductValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MinimumLength(2).MaximumLength(200);
        RuleFor(x => x.Variants).NotEmpty().WithMessage("يجب إضافة متغير واحد على الأقل للمنتج.");
        RuleForEach(x => x.Variants).ChildRules(v =>
        {
            v.RuleFor(i => i.Sku).NotEmpty().MaximumLength(80);
            v.RuleFor(i => i.PricePiasters).GreaterThan(0);
            v.RuleFor(i => i.StockOnHand).GreaterThanOrEqualTo(0);
            v.RuleFor(i => i.WeightGrams).GreaterThanOrEqualTo(0);
        });
    }
}

public sealed class CreateProductHandler(
    IStoreRepository stores,
    IProductRepository products,
    ICatalogCacheInvalidator cacheInvalidator,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<ProductDetailDto>> Handle(CreateProductCommand cmd, CancellationToken ct)
    {
        var store = await stores.GetByIdAsync(cmd.StoreId, ct);
        if (store is null)
        {
            return Error.NotFound("store.not_found", "المتجر غير موجود.");
        }

        var normalizedSkus = cmd.Variants.Select(v => v.Sku.Trim().ToUpperInvariant()).ToList();
        if (normalizedSkus.Distinct(StringComparer.Ordinal).Count() != normalizedSkus.Count)
        {
            return Error.Validation("catalog.duplicate_sku", "لا يمكن تكرار نفس الـ SKU داخل المنتج.");
        }

        foreach (var sku in normalizedSkus)
        {
            if (await products.SkuExistsAsync(cmd.StoreId, sku, null, ct))
            {
                return Error.Conflict("catalog.sku_exists", $"رمز SKU ({sku}) مستخدم بالفعل في متجرك.");
            }
        }

        var productResult = Product.Create(
            cmd.StoreId, cmd.Name, cmd.Slug, cmd.Category, cmd.Description,
            cmd.PrimaryImageUrl, cmd.GalleryUrls, cmd.IsPublished, cmd.IsFeatured, clock.UtcNow);
        if (productResult.IsFailure)
        {
            return productResult.Error;
        }

        var product = productResult.Value;
        foreach (var v in cmd.Variants)
        {
            var vr = product.AddVariant(v.Sku, v.Size, v.Color, v.PricePiasters, v.StockOnHand, v.WeightGrams);
            if (vr.IsFailure)
            {
                return vr.Error;
            }
        }

        products.Add(product);
        await uow.CommitAsync(ct);
        await cacheInvalidator.InvalidateStoreAsync(store.Id, store.Slug, ct);

        return ToDetailDto(product);
    }

    public static ProductDetailDto ToDetailDto(Product p) => new(
        p.Id,
        p.StoreId,
        p.Name,
        p.Slug,
        p.Category,
        p.Description,
        p.PrimaryImageUrl,
        p.GalleryUrls,
        p.IsPublished,
        p.IsFeatured,
        p.Variants.Select(v => new ProductVariantDto(
            v.Id, v.Sku, v.Size, v.Color, v.DisplayLabel,
            v.PricePiasters, v.StockOnHand, v.StockReserved, v.AvailableStock, v.WeightGrams)).ToList());
}
