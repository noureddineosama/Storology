using FluentValidation;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Common;

namespace Storology.Application.Features.Identity.Commands.ChangePassword;

public sealed record ChangePasswordCommand(
    Guid MerchantId,
    string CurrentPassword,
    string NewPassword);

public sealed class ChangePasswordValidator : AbstractValidator<ChangePasswordCommand>
{
    public ChangePasswordValidator()
    {
        RuleFor(x => x.MerchantId).NotEmpty();
        RuleFor(x => x.CurrentPassword).NotEmpty().WithMessage("كلمة المرور الحالية مطلوبة.");
        RuleFor(x => x.NewPassword).NotEmpty().MinimumLength(8).MaximumLength(100)
            .WithMessage("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.");
    }
}

public sealed class ChangePasswordHandler(IIdentityAuthService authService)
{
    public Task<Result> Handle(ChangePasswordCommand cmd, CancellationToken ct) =>
        authService.ChangePasswordAsync(cmd.MerchantId, cmd.CurrentPassword, cmd.NewPassword, ct);
}
