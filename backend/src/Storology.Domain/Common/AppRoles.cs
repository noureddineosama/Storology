namespace Storology.Domain.Common;

public static class AppRoles
{
    public const string Merchant = "Merchant";
    public const string Admin = "Admin";
    public const string Owner = "Owner";

    public static readonly string[] All = [Merchant, Admin, Owner];
}
