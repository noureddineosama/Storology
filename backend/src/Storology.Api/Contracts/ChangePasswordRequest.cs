namespace Storology.Api.Contracts;

public sealed record ChangePasswordRequest(
    string CurrentPassword,
    string NewPassword);
