using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Storology.Application.Common.Interfaces;
using Storology.Infrastructure.Options;

namespace Storology.Infrastructure.Services.Email;

public sealed class SmtpEmailSender(
    IOptions<EmailOptions> options,
    IHostEnvironment environment,
    ILogger<SmtpEmailSender> logger) : IEmailSender
{
    public async Task SendVerificationCodeAsync(string toEmail, string merchantName, string sixDigitCode, CancellationToken ct = default)
    {
        var opts = options.Value;
        using var message = new MailMessage
        {
            From = new MailAddress(opts.FromAddress, opts.FromName),
            Subject = $"كود التحقق لحسابك في Storology: {sixDigitCode}",
            IsBodyHtml = true,
            Body = $"""
                    <div dir="rtl" style="font-family: sans-serif; padding: 24px; background: #F6F7F7; color: #0B1210;">
                      <h2 style="color: #0B6B53;">أهلًا {WebUtility.HtmlEncode(merchantName)}</h2>
                      <p>كود التحقق الخاص ببريدك الإلكتروني في <strong>Storology</strong> هو:</p>
                      <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; padding: 16px 24px; background: #0A100F; color: #57E3B5; border-radius: 16px; display: inline-block; direction: ltr;">
                        {sixDigitCode}
                      </div>
                      <p style="color: #5B6964; margin-top: 16px;">الكود صالح لمدة 15 دقيقة.</p>
                    </div>
                    """
        };
        message.To.Add(new MailAddress(toEmail, merchantName));

        using var client = new SmtpClient(opts.SmtpHost, opts.SmtpPort)
        {
            EnableSsl = opts.UseSsl,
            Timeout = 3000
        };

        if (!string.IsNullOrEmpty(opts.Username))
        {
            client.Credentials = new NetworkCredential(opts.Username, opts.Password ?? string.Empty);
        }

        try
        {
            await client.SendMailAsync(message, ct);
        }
        catch (Exception ex) when (environment.IsDevelopment())
        {
            logger.LogWarning(ex,
                "Local SMTP ({Host}:{Port}) unavailable in Development. Verification OTP issued for {Email}: {OtpCode}",
                opts.SmtpHost, opts.SmtpPort, toEmail, sixDigitCode);
        }
    }
}
