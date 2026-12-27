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
using Riok.Mapperly.Abstractions;
using Storology.Application.Features.Catalog.Dtos;
using Storology.Application.Features.Checkout.Dtos;
using Storology.Application.Features.Identity.Dtos;
using Storology.Application.Features.Shipping.Dtos;
using Storology.Application.Features.Stores.Dtos;
using Storology.Application.Features.Wallet.Dtos;

namespace Storology.Application.Common.Mappings;

[Mapper(RequiredMappingStrategy = RequiredMappingStrategy.Target)]
public static partial class StorologyMapper
{
    [MapProperty(nameof(Store.Id), nameof(StoreDto.StoreId))]
    public static partial StoreDto ToStoreDto(this Store store);

    [MapProperty(nameof(Store.Id), nameof(StorefrontStoreDto.StoreId))]
    public static partial StorefrontStoreDto ToStorefrontStoreDto(this Store store);

    [MapProperty(nameof(Store.Id), nameof(CurrentStoreSummaryDto.StoreId))]
    public static partial CurrentStoreSummaryDto ToCurrentStoreSummaryDto(this Store store);

    [MapProperty(nameof(Product.Id), nameof(ProductDetailDto.ProductId))]
    public static partial ProductDetailDto ToProductDetailDto(this Product product);

    [MapProperty(nameof(ProductVariant.Id), nameof(ProductVariantDto.VariantId))]
    public static partial ProductVariantDto ToProductVariantDto(this ProductVariant variant);

    [MapProperty(nameof(Order.Id), nameof(PlaceCheckoutOrderResult.OrderId))]
    [MapProperty(nameof(Order.Status), nameof(PlaceCheckoutOrderResult.OrderStatus))]
    public static partial PlaceCheckoutOrderResult ToPlaceCheckoutOrderResult(this Order order);

    [MapProperty(nameof(WalletEntry.Id), nameof(WalletEntryDto.EntryId))]
    public static partial WalletEntryDto ToWalletEntryDto(this WalletEntry entry);

    public static partial ShipmentEventDto ToShipmentEventDto(this ShipmentEvent shipmentEvent);
}
