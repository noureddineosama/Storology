using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Storology.Api.Extensions;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Infrastructure.Services.Auth;

namespace Storology.Api.Hubs;

[Authorize(Policy = SecurityPolicies.RequireStoreOwner)]
public sealed class MerchantHub(IStoreRepository stores) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var storeIdClaim = Context.User?.FindFirst(IdentityAuthService.StoreIdClaimType)?.Value;
        Guid? storeId = Guid.TryParse(storeIdClaim, out var parsed) ? parsed : null;

        if (!storeId.HasValue && Context.User is not null)
        {
            var merchantId = Context.User.GetRequiredMerchantId();
            var store = await stores.GetByMerchantIdAsync(merchantId);
            storeId = store?.Id;
        }

        if (storeId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(storeId.Value));
        }

        await base.OnConnectedAsync();
    }

    public static string GroupName(Guid storeId) => $"store:{storeId:N}";
}

public sealed class TrackingHub(ITrackingTokenService tokenService) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var token = Context.GetHttpContext()?.Request.Query["token"].ToString();
        if (string.IsNullOrWhiteSpace(token) || !tokenService.TryValidateToken(token, out _, out var orderId))
        {
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(orderId));
        await base.OnConnectedAsync();
    }

    public static string GroupName(Guid orderId) => $"order:{orderId:N}";
}

public sealed class SignalRRealtimeNotifier(
    IHubContext<MerchantHub> merchantHub,
    IHubContext<TrackingHub> trackingHub) : IRealtimeNotifier
{
    public Task NotifyOrderPlacedAsync(Guid storeId, Guid orderId, string orderNumber, CancellationToken ct = default) =>
        merchantHub.Clients.Group(MerchantHub.GroupName(storeId))
            .SendAsync("OrderPlaced", new { storeId, orderId, orderNumber }, ct);

    public async Task NotifyPaymentStatusChangedAsync(
        Guid storeId,
        Guid orderId,
        string paymentStatus,
        string orderStatus,
        CancellationToken ct = default)
    {
        var payload = new { storeId, orderId, paymentStatus, orderStatus };
        await merchantHub.Clients.Group(MerchantHub.GroupName(storeId))
            .SendAsync("PaymentStatusChanged", payload, ct);
        await trackingHub.Clients.Group(TrackingHub.GroupName(orderId))
            .SendAsync("PaymentStatusChanged", payload, ct);
    }

    public async Task NotifyShipmentStatusChangedAsync(
        Guid storeId,
        Guid orderId,
        Guid shipmentId,
        string shipmentStatus,
        string orderStatus,
        CancellationToken ct = default)
    {
        var payload = new { storeId, orderId, shipmentId, shipmentStatus, orderStatus };
        await merchantHub.Clients.Group(MerchantHub.GroupName(storeId))
            .SendAsync("ShipmentStatusChanged", payload, ct);
        await trackingHub.Clients.Group(TrackingHub.GroupName(orderId))
            .SendAsync("ShipmentStatusChanged", payload, ct);
    }
}
