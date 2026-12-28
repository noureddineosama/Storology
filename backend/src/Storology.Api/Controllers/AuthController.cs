using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Storology.Api.Common;
using Storology.Api.Contracts;
using Storology.Api.Extensions;
using Storology.Api.Security;
using Storology.Application.Common.Interfaces;
using Storology.Application.Features.Identity.Commands.ChangePassword;
using Storology.Application.Features.Identity.Commands.LoginMerchant;
using Storology.Application.Features.Identity.Commands.RegisterMerchant;
using Storology.Application.Features.Identity.Commands.ResendVerificationCode;
using Storology.Application.Features.Identity.Commands.VerifyMerchantEmail;
using Storology.Application.Features.Identity.Dtos;
using Storology.Application.Features.Identity.Queries.GetCurrentMerchant;
using Storology.Domain.Common;
using Wolverine;

namespace Storology.Api.Controllers;

[Route("api/auth")]
public sealed class AuthController(IMessageBus bus, IIdentityAuthService authService, IAntiforgery antiforgery) : ApiControllerBase
{
    [HttpGet("csrf")]
    public IActionResult GetCsrf()
    {
        var tokens = antiforgery.GetAndStoreTokens(HttpContext);
        return Ok(new { token = tokens.RequestToken });
    }

    [HttpPost("register")]
    [EnableRateLimiting(SecurityPolicies.AuthRateLimit)]
    public async Task<IActionResult> Register([FromBody] RegisterMerchantCommand command, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<RegisterMerchantResult>>(command, ct), StatusCodes.Status201Created);

    [HttpPost("verify-email")]
    [EnableRateLimiting(SecurityPolicies.AuthRateLimit)]
    public async Task<IActionResult> VerifyEmail([FromBody] VerifyMerchantEmailCommand command, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<VerifyMerchantEmailResult>>(command, ct));

    [HttpPost("resend-code")]
    [EnableRateLimiting(SecurityPolicies.AuthRateLimit)]
    public async Task<IActionResult> ResendCode([FromBody] ResendVerificationCodeCommand command, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<ResendVerificationCodeResult>>(command, ct));

    [HttpPost("login")]
    [EnableRateLimiting(SecurityPolicies.AuthRateLimit)]
    public async Task<IActionResult> Login([FromBody] LoginMerchantCommand command, CancellationToken ct) =>
        ToActionResult(await bus.InvokeAsync<Result<LoginMerchantResult>>(command, ct));

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await authService.SignOutAsync(ct);
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        var merchantId = User.GetRequiredMerchantId();
        return ToActionResult(await bus.InvokeAsync<Result<CurrentMerchantDto>>(new GetCurrentMerchantQuery(merchantId), ct));
    }

    [HttpPost("change-password")]
    [Authorize(Policy = SecurityPolicies.RequireMerchant)]
    [EnableRateLimiting(SecurityPolicies.AuthRateLimit)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest req, CancellationToken ct)
    {
        var cmd = new ChangePasswordCommand(User.GetRequiredMerchantId(), req.CurrentPassword, req.NewPassword);
        return ToActionResult(await bus.InvokeAsync<Result>(cmd, ct), StatusCodes.Status204NoContent);
    }
}
