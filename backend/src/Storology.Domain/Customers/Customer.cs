using Storology.Domain.Common;

namespace Storology.Domain.Customers;

public sealed class Customer : Entity
{
    public Guid StoreId { get; private set; }
    public string FullName { get; private set; } = string.Empty;
    public string Phone { get; private set; } = string.Empty;
    public string? AltPhone { get; private set; }
    public string? Email { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    private Customer() { }

    public static Customer Create(
        Guid storeId,
        string fullName,
        string phone,
        string? altPhone,
        string? email,
        DateTimeOffset nowUtc)
    {
        return new Customer
        {
            StoreId = storeId,
            FullName = fullName.Trim(),
            Phone = NormalizePhone(phone),
            AltPhone = string.IsNullOrWhiteSpace(altPhone) ? null : NormalizePhone(altPhone),
            Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant(),
            CreatedAtUtc = nowUtc
        };
    }

    public static string NormalizePhone(string phone) =>
        new(phone.Where(char.IsDigit).ToArray());
}
