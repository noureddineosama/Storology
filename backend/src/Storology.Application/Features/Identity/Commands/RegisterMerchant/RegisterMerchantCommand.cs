using System.Security.Cryptography;
using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;
using Storology.Domain.Entities;

namespace Storology.Application.Features.Identity.Commands.RegisterMerchant;

public sealed record RegisterMerchantCommand(string FullName, string Email, string Password);

public sealed record RegisterMerchantResult(Guid MerchantId, string Email, bool RequiresEmailVerification);

public sealed class RegisterMerchantValidator : AbstractValidator<RegisterMerchantCommand>
{
    public RegisterMerchantValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MinimumLength(2).MaximumLength(120);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(200);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8).MaximumLength(128);
    }
}

public sealed class RegisterMerchantHandler(
    IIdentityAuthService identityAuth,
    IMerchantRepository merchants,
    IEmailSender emailSender,
    IUnitOfWork uow,
    IClock clock)
{
    public async Task<Result<RegisterMerchantResult>> Handle(RegisterMerchantCommand command, CancellationToken ct)
    {
        var normalizedEmail = command.Email.Trim().ToLowerInvariant();
        var existing = await merchants.GetByEmailAsync(normalizedEmail, ct);
        if (existing is not null)
        {
            return Error.Conflict("auth.email_exists", "ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ ظ…ط³ط¬ظ„ ط¨ط§ظ„ظپط¹ظ„.");
        }

        var identityResult = await identityAuth.CreateUserAsync(normalizedEmail, command.Password, ct);
        if (identityResult.IsFailure)
        {
            return identityResult.Error;
        }

        var now = clock.UtcNow;
        var merchant = Merchant.Create(identityResult.Value, normalizedEmail, command.FullName, now);
        var code = GenerateSixDigitCode();
        merchant.IssueVerificationCode(identityAuth.HashOtp(code), now.AddMinutes(15));

        merchants.Add(merchant);
        await uow.CommitAsync(ct);

        await emailSender.SendVerificationCodeAsync(merchant.Email, merchant.FullName, code, ct);

        return new RegisterMerchantResult(merchant.Id, merchant.Email, true);
    }

    internal static string GenerateSixDigitCode()
    {
        var value = RandomNumberGenerator.GetInt32(0, 1_000_000);
        return value.ToString("D6");
    }
}
