using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Mappings;
using Storology.Application.Features.Catalog.Dtos;

namespace Storology.Application.Features.Catalog.Commands.CreateProduct;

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

        return product.ToProductDetailDto();
    }
}
