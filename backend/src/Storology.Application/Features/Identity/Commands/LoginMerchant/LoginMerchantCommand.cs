using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Application.Features.Identity.Commands.LoginMerchant;

public sealed record LoginMerchantCommand(string Email, string Password);

public sealed record LoginMerchantResult(
    Guid MerchantId,
    string Email,
    string FullName,
    bool EmailVerified,
    Guid? StoreId,
    string? StoreSlug);

public sealed class LoginMerchantValidator : AbstractValidator<LoginMerchantCommand>
{
    public LoginMerchantValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Password).NotEmpty();
    }
}

public sealed class LoginMerchantHandler(
    IIdentityAuthService identityAuth,
    IMerchantRepository merchants,
    IStoreRepository stores)
{
    public async Task<Result<LoginMerchantResult>> Handle(LoginMerchantCommand command, CancellationToken ct)
    {
        var normalizedEmail = command.Email.Trim().ToLowerInvariant();
        var credResult = await identityAuth.ValidateCredentialsAsync(normalizedEmail, command.Password, ct);
        if (credResult.IsFailure)
        {
            return credResult.Error;
        }

        var merchant = await merchants.GetByIdAsync(credResult.Value, ct);
        if (merchant is null)
        {
            return Error.Unauthorized("auth.invalid_credentials", "ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ ط£ظˆ ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط؛ظٹط± طµط­ظٹط­ط©.");
        }

        if (!merchant.EmailVerified)
        {
            return Error.Forbidden("auth.email_not_verified", "ظٹط±ط¬ظ‰ طھط£ظƒظٹط¯ ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ ط¨ظƒظˆط¯ ط§ظ„طھط­ظ‚ظ‚ ط£ظˆظ„ظ‹ط§.");
        }

        var store = await stores.GetByMerchantIdAsync(merchant.Id, ct);
        await identityAuth.SignInAsync(merchant.Id, merchant.Email, merchant.FullName, store?.Id, ct);

        return new LoginMerchantResult(
            merchant.Id,
            merchant.Email,
            merchant.FullName,
            merchant.EmailVerified,
            store?.Id,
            store?.Slug);
    }
}
