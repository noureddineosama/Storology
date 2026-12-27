using FluentValidation;

namespace Storology.Application.Common.Validators;

public static class CommonValidationRules
{
    public static IRuleBuilderOptions<T, string> EgyptianMobilePhone<T>(this IRuleBuilder<T, string> ruleBuilder) =>
        ruleBuilder
            .NotEmpty()
            .Matches(@"^01[0-9]{9}$")
            .WithMessage("رقم الموبايل المصري غير صحيح (مثال: 01012345678).");

    public static IRuleBuilderOptions<T, string> SixDigitOtp<T>(this IRuleBuilder<T, string> ruleBuilder) =>
        ruleBuilder
            .NotEmpty()
            .Matches("^[0-9]{6}$")
            .WithMessage("كود التحقق يجب أن يكون 6 أرقام.");
}
