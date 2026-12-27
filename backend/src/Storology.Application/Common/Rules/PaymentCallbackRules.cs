using Storology.Common;

namespace Storology.Application.Common.Rules;

public static class PaymentCallbackRules
{
    public static Result ValidateAmountAndCurrency(
        long expectedPiasters,
        string expectedCurrency,
        long actualPiasters,
        string actualCurrency)
    {
        if (actualPiasters != expectedPiasters ||
            !string.Equals(actualCurrency, expectedCurrency, StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure(Error.Validation("payment.amount_mismatch", "المبلغ أو العملة في إشعار الدفع لا يطابق الطلب."));
        }

        return Result.Success();
    }
}
