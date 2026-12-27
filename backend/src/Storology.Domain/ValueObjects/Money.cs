using Storology.Domain.Common;

namespace Storology.Domain.ValueObjects;

public readonly record struct Money
{
    public const string DefaultCurrency = "EGP";

    public long AmountPiasters { get; }
    public string Currency { get; }

    private Money(long amountPiasters, string currency)
    {
        AmountPiasters = amountPiasters;
        Currency = currency;
    }

    public static Money Zero(string currency = DefaultCurrency) => new(0, currency);

    public static Result<Money> FromPiasters(long piasters, string currency = DefaultCurrency)
    {
        if (string.IsNullOrWhiteSpace(currency) || currency.Length != 3)
        {
            return Error.Validation("money.invalid_currency", "Currency must be a 3-letter ISO code.");
        }

        return new Money(piasters, currency.ToUpperInvariant());
    }

    public static Result<Money> FromNonNegativePiasters(long piasters, string currency = DefaultCurrency)
    {
        if (piasters < 0)
        {
            return Error.Validation("money.negative_amount", "Amount cannot be negative.");
        }

        return FromPiasters(piasters, currency);
    }

    public Money Add(Money other)
    {
        EnsureSameCurrency(other);
        return new Money(checked(AmountPiasters + other.AmountPiasters), Currency);
    }

    public Money Multiply(int quantity)
    {
        if (quantity < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(quantity), "Quantity cannot be negative.");
        }

        return new Money(checked(AmountPiasters * quantity), Currency);
    }

    public Money CalculatePercentage(decimal rate)
    {
        var piasters = (long)Math.Round(AmountPiasters * rate, MidpointRounding.AwayFromZero);
        return new Money(piasters, Currency);
    }

    public decimal ToMajorUnits() => AmountPiasters / 100m;

    private void EnsureSameCurrency(Money other)
    {
        if (!string.Equals(Currency, other.Currency, StringComparison.Ordinal))
        {
            throw new InvalidOperationException($"Currency mismatch: {Currency} vs {other.Currency}.");
        }
    }
}
