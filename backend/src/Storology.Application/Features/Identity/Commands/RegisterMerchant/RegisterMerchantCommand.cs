using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using System.Security.Cryptography;
using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Application.Features.Identity.Dtos;

namespace Storology.Application.Features.Identity.Commands.RegisterMerchant;

public sealed record RegisterMerchantCommand(string FullName, string Email, string Password);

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
            return Error.Conflict("auth.email_exists", "البريد الإلكتروني مسجل بالفعل.");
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

        return new RegisterMerchantResult(merchant.Id, merchant.Email, true, code);
    }

    internal static string GenerateSixDigitCode()
    {
        var value = RandomNumberGenerator.GetInt32(0, 1_000_000);
        return value.ToString("D6");
    }
}
