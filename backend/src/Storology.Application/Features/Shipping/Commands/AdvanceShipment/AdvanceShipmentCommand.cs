using FluentValidation;
using Storology.Application.Ports;
using Storology.Common;

namespace Storology.Application.Features.Shipping.Commands.AdvanceShipment;

public sealed record AdvanceShipmentCommand(Guid StoreId, Guid ShipmentId);

public sealed record ListStoreShipmentsQuery(Guid StoreId);

public sealed record LookupTrackingCommand(string StoreSlug, string Code, string Phone);

public sealed record GetPublicTrackingQuery(string StoreSlug, string TrackingToken);

public sealed record ShipmentEventDto(
    string Status,
    string TitleAr,
    string DescriptionAr,
    DateTimeOffset OccurredAtUtc);

public sealed record StoreShipmentDto(
    Guid ShipmentId,
    Guid OrderId,
    string OrderNumber,
    string CustomerName,
    string Governorate,
    string Carrier,
    string TrackingNumber,
    string Status,
    string OrderStatus,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset EtaFromUtc,
    DateTimeOffset EtaToUtc,
    IReadOnlyList<ShipmentEventDto> Events);

public sealed record TrackingLookupResult(
    string TrackingToken,
    string OrderNumber,
    string TrackingNumber);

public sealed record PublicTrackingItemDto(
    string ProductName,
    string VariantLabel,
    int Quantity,
    long LineTotalPiasters);

public sealed record PublicTrackingDto(
    string StoreName,
    string StoreSlug,
    string StoreContactPhone,
    Guid OrderId,
    string OrderNumber,
    string OrderStatus,
    string TrackingNumber,
    string Carrier,
    string ShipmentStatus,
    int TotalWeightGrams,
    string RecipientName,
    string Governorate,
    long SubtotalPiasters,
    long ShippingFeePiasters,
    long TotalPiasters,
    string Currency,
    DateTimeOffset EtaFromUtc,
    DateTimeOffset EtaToUtc,
    IReadOnlyList<ShipmentEventDto> Events,
    IReadOnlyList<PublicTrackingItemDto> Items);

public sealed class LookupTrackingValidator : AbstractValidator<LookupTrackingCommand>
{
    public LookupTrackingValidator()
    {
        RuleFor(x => x.StoreSlug).NotEmpty();
        RuleFor(x => x.Code).NotEmpty().MaximumLength(60);
        RuleFor(x => x.Phone).NotEmpty().MaximumLength(30);
    }
}

public interface ITrackingQueryService
{
    Task<IReadOnlyList<StoreShipmentDto>> ListStoreShipmentsAsync(Guid storeId, CancellationToken ct = default);
    Task<(Guid StoreId, Guid OrderId, string OrderNumber, string TrackingNumber)?> FindForTrackingLookupAsync(
        string storeSlug,
        string code,
        string normalizedPhone,
        CancellationToken ct = default);
    Task<PublicTrackingDto?> GetPublicTrackingAsync(Guid storeId, Guid orderId, CancellationToken ct = default);
}

public sealed class AdvanceShipmentHandler(
    IShipmentRepository shipments,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<string>> Handle(AdvanceShipmentCommand cmd, CancellationToken ct)
    {
        var shipment = await shipments.GetByIdWithEventsAsync(cmd.StoreId, cmd.ShipmentId, ct);
        if (shipment is null)
        {
            return Error.NotFound("shipment.not_found", "الشحنة غير موجودة في متجرك.");
        }

        var result = shipment.AdvanceNext(clock.UtcNow);
        if (result.IsFailure)
        {
            return result.Error;
        }

        await uow.CommitAsync(ct);
        return shipment.Status.ToString();
    }
}

public sealed class ListStoreShipmentsHandler(ITrackingQueryService queryService)
{
    public async Task<Result<IReadOnlyList<StoreShipmentDto>>> Handle(ListStoreShipmentsQuery query, CancellationToken ct) =>
        Result.Success(await queryService.ListStoreShipmentsAsync(query.StoreId, ct));
}

public sealed class LookupTrackingHandler(
    ITrackingQueryService queryService,
    ITrackingTokenService tokenService)
{
    public async Task<Result<TrackingLookupResult>> Handle(LookupTrackingCommand cmd, CancellationToken ct)
    {
        var normalizedPhone = Domain.Entities.Customer.NormalizePhone(cmd.Phone);
        var match = await queryService.FindForTrackingLookupAsync(
            cmd.StoreSlug.Trim().ToLowerInvariant(),
            cmd.Code.Trim(),
            normalizedPhone,
            ct);

        if (match is null)
        {
            return Error.NotFound("tracking.not_found", "لم يتم العثور على طلب مطابق لرقم الطلب/التتبع ورقم الهاتف.");
        }

        var token = tokenService.IssueToken(match.Value.StoreId, match.Value.OrderId, TimeSpan.FromHours(24));
        return new TrackingLookupResult(token, match.Value.OrderNumber, match.Value.TrackingNumber);
    }
}

public sealed class GetPublicTrackingHandler(
    IStoreRepository stores,
    ITrackingTokenService tokenService,
    ITrackingQueryService queryService)
{
    public async Task<Result<PublicTrackingDto>> Handle(GetPublicTrackingQuery query, CancellationToken ct)
    {
        if (!tokenService.TryValidateToken(query.TrackingToken, out var tokenStoreId, out var orderId))
        {
            return Error.Unauthorized("tracking.invalid_token", "رابط التتبع غير صالح أو منتهي الصلاحية.");
        }

        var store = await stores.GetBySlugAsync(query.StoreSlug.Trim().ToLowerInvariant(), ct);
        if (store is null || store.Id != tokenStoreId)
        {
            return Error.NotFound("tracking.not_found", "الشحنة غير موجودة في هذا المتجر.");
        }

        var dto = await queryService.GetPublicTrackingAsync(store.Id, orderId, ct);
        return dto is null ? Error.NotFound("tracking.not_found", "الشحنة غير موجودة.") : dto;
    }
}
