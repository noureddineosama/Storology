using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.Services.Shipping;

public sealed class MockShippingProvider(IShipmentRepository shipments, IClock clock) : IShippingProvider
{
    public string CarrierName => "Mock Shipping";

    public Task<string> CreateTrackingNumberAsync(Guid storeId, Guid orderId, CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(clock.UtcNow.UtcDateTime);
        return shipments.GenerateNextTrackingNumberAsync(today, ct);
    }
}
