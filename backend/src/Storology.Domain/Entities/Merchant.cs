using Storology.Domain.Common;
using Storology.Domain.Primitives;

namespace Storology.Domain.Entities;

public sealed class Merchant : AggregateRoot
{
    public const int MaxVerificationAttempts = 5;

    public string Email { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public bool EmailVerified { get; private set; }
    public string? VerificationCodeHash { get; private set; }
    public DateTimeOffset? VerificationCodeExpiresAtUtc { get; private set; }
    public int VerificationFailedAttempts { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    private Merchant() { }

    public static Merchant Create(Guid identityUserId, string email, string fullName, DateTimeOffset nowUtc)
    {
        return new Merchant
        {
            Id = identityUserId,
            Email = email.Trim().ToLowerInvariant(),
            FullName = fullName.Trim(),
            EmailVerified = false,
            CreatedAtUtc = nowUtc
        };
    }

    public void IssueVerificationCode(string codeHash, DateTimeOffset expiresAtUtc)
    {
        VerificationCodeHash = codeHash;
        VerificationCodeExpiresAtUtc = expiresAtUtc;
        VerificationFailedAttempts = 0;
    }

    public Result VerifyCode(Func<string, bool> hashMatches, DateTimeOffset nowUtc)
    {
        if (EmailVerified)
        {
            return Result.Success();
        }

        if (string.IsNullOrEmpty(VerificationCodeHash) || VerificationCodeExpiresAtUtc is null)
        {
            return Result.Failure(Error.Validation("auth.otp_missing", "لا يوجد كود تحقق نشط. اطلب كودًا جديدًا."));
        }

        if (VerificationFailedAttempts >= MaxVerificationAttempts)
        {
            InvalidateCode();
            return Result.Failure(Error.Validation("auth.otp_locked", "تم تجاوز الحد الأقصى لمحاولات إدخال الكود. اطلب كودًا جديدًا."));
        }

        if (nowUtc > VerificationCodeExpiresAtUtc.Value)
        {
            InvalidateCode();
            return Result.Failure(Error.Validation("auth.otp_expired", "انتهت صلاحية كود التحقق. اطلب كودًا جديدًا."));
        }

        if (!hashMatches(VerificationCodeHash))
        {
            VerificationFailedAttempts++;
            if (VerificationFailedAttempts >= MaxVerificationAttempts)
            {
                InvalidateCode();
                return Result.Failure(Error.Validation("auth.otp_locked", "تم تجاوز الحد الأقصى لمحاولات إدخال الكود. اطلب كودًا جديدًا."));
            }

            return Result.Failure(Error.Validation("auth.otp_invalid", "كود التحقق غير صحيح."));
        }

        EmailVerified = true;
        InvalidateCode();
        return Result.Success();
    }

    public void MarkVerifiedForSeed()
    {
        EmailVerified = true;
        InvalidateCode();
    }

    private void InvalidateCode()
    {
        VerificationCodeHash = null;
        VerificationCodeExpiresAtUtc = null;
        VerificationFailedAttempts = 0;
    }
}
