using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Application.Features.Identity.Commands.VerifyMerchantEmail;

public sealed record VerifyMerchantEmailCommand(string Email, string Code);

public sealed record VerifyMerchantEmailResult(Guid MerchantId, string Email, string FullName, Guid? StoreId);

public sealed class VerifyMerchantEmailValidator : AbstractValidator<VerifyMerchantEmailCommand>
{
    public VerifyMerchantEmailValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Code).NotEmpty().Matches("^[0-9]{6}$").WithMessage("كود التحقق يجب أن يكون 6 أرقام.");
    }
}

public sealed class VerifyMerchantEmailHandler(
    IMerchantRepository merchants,
    IStoreRepository stores,
    IIdentityAuthService identityAuth,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<VerifyMerchantEmailResult>> Handle(VerifyMerchantEmailCommand command, CancellationToken ct)
    {
        var normalizedEmail = command.Email.Trim().ToLowerInvariant();
        var merchant = await merchants.GetByEmailAsync(normalizedEmail, ct);
        if (merchant is null)
        {
            return Error.Validation("auth.otp_invalid", "كود التحقق أو البريد الإلكتروني غير صحيح.");
        }

        var verifyResult = merchant.VerifyCode(hash => identityAuth.VerifyOtpHash(command.Code, hash), clock.UtcNow);
        await uow.CommitAsync(ct);

        if (verifyResult.IsFailure)
        {
            return verifyResult.Error;
        }

        var store = await stores.GetByMerchantIdAsync(merchant.Id, ct);
        await identityAuth.SignInAsync(merchant.Id, merchant.Email, merchant.FullName, store?.Id, ct);

        return new VerifyMerchantEmailResult(merchant.Id, merchant.Email, merchant.FullName, store?.Id);
    }
}
