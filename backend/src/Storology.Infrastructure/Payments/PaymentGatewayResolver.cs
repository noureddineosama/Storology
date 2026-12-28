using Microsoft.Extensions.Hosting;
using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.Payments;

public sealed class PaymentGatewayResolver(
    IEnumerable<IPaymentGateway> gateways,
    IStorePaymentSettingsRepository paymentSettings,
    IHostEnvironment environment) : IPaymentGatewayResolver
{
    public async Task<IPaymentGateway> ResolveForStoreAsync(Guid storeId, CancellationToken ct = default)
    {
        var settings = await paymentSettings.GetByStoreIdAsync(storeId, ct);
        if (environment.IsDevelopment() && (settings is null || settings.UseFakeGateway))
        {
            var fake = ResolveByProviderName(FakePaymentGateway.Name);
            if (fake is not null)
            {
                return fake;
            }
        }

        return ResolveByProviderName(PaymobPaymentGateway.Name)
            ?? ResolveByProviderName(FakePaymentGateway.Name)
            ?? throw new InvalidOperationException("No payment gateway registered.");
    }

    public IPaymentGateway? ResolveByProviderName(string providerName)
    {
        if (string.Equals(providerName, FakePaymentGateway.Name, StringComparison.OrdinalIgnoreCase) &&
            !environment.IsDevelopment())
        {
            return null;
        }

        return gateways.FirstOrDefault(g => string.Equals(g.ProviderName, providerName, StringComparison.OrdinalIgnoreCase));
    }
}
