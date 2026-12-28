using FluentValidation;
using Storology.Application.Features.Identity.Commands.RegisterMerchant;
using Storology.Application.Features.Identity.Dtos;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Common;

namespace Storology.Application.Features.Identity.Commands.ResendVerificationCode;

public sealed record ResendVerificationCodeCommand(string Email);

public sealed class ResendVerificationCodeValidator : AbstractValidator<ResendVerificationCodeCommand>
{
    public ResendVerificationCodeValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
    }
}

public sealed class ResendVerificationCodeHandler(
    IMerchantRepository merchants,
    IIdentityAuthService identityAuth,
    IEmailSender emailSender,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<ResendVerificationCodeResult>> Handle(ResendVerificationCodeCommand command, CancellationToken ct)
    {
        var normalizedEmail = command.Email.Trim().ToLowerInvariant();
        var merchant = await merchants.GetByEmailAsync(normalizedEmail, ct);
        if (merchant is null || merchant.EmailVerified)
        {
            // Do not leak account existence
            return new ResendVerificationCodeResult(null);
        }

        var code = RegisterMerchantHandler.GenerateSixDigitCode();
        merchant.IssueVerificationCode(identityAuth.HashOtp(code), clock.UtcNow.AddMinutes(15));
        await uow.CommitAsync(ct);

        await emailSender.SendVerificationCodeAsync(merchant.Email, merchant.FullName, code, ct);
        return new ResendVerificationCodeResult(code);
    }
}
