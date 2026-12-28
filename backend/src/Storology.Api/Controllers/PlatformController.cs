using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Storology.Api.Common;
using Storology.Api.Extensions;
using Storology.Api.Security;
using Storology.Domain.Common;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Wallets.Enums;
using Storology.Infrastructure.Persistence;

namespace Storology.Api.Controllers;

[Route("api/platform")]
public sealed class PlatformController(
    StorologyDbContext db,
    UserManager<ApplicationUser> userManager) : ApiControllerBase
{
    public sealed record SetAdminRoleRequest(bool IsAdmin);
    public sealed record SetUserBlockedRequest(bool IsBlocked);

    [HttpGet("overview")]
    [Authorize(Policy = SecurityPolicies.RequireAdmin)]
    public async Task<IActionResult> GetOverview(CancellationToken ct)
    {
        var stores = await db.Stores
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedAtUtc)
            .Select(s => new
            {
                s.Id,
                s.Name,
                s.Slug,
                s.Category,
                s.OwnerName,
                s.ContactEmail,
                s.ContactPhone,
                s.Governorate,
                s.CreatedAtUtc
            })
            .ToListAsync(ct);

        var productCounts = await db.Products
            .AsNoTracking()
            .GroupBy(p => p.StoreId)
            .Select(g => new { StoreId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.StoreId, x => x.Count, ct);

        var orderStats = await db.Orders
            .AsNoTracking()
            .GroupBy(o => o.StoreId)
            .Select(g => new
            {
                StoreId = g.Key,
                OrderCount = g.Count(),
                GmvPiasters = g.Where(o => o.Status != OrderStatus.Cancelled).Sum(o => (long?)o.TotalPiasters) ?? 0L
            })
            .ToDictionaryAsync(x => x.StoreId, x => x, ct);

        var commissionByStore = await db.WalletEntries
            .AsNoTracking()
            .Where(w => w.EntryType == WalletEntryType.OrderCommission)
            .GroupBy(w => w.StoreId)
            .Select(g => new
            {
                StoreId = g.Key,
                CommissionPiasters = g.Sum(w => (long?)Math.Abs(w.AmountPiasters)) ?? 0L
            })
            .ToDictionaryAsync(x => x.StoreId, x => x.CommissionPiasters, ct);

        var totalMerchants = await db.Merchants.AsNoTracking().CountAsync(ct);
        var totalProducts = await db.Products.AsNoTracking().CountAsync(ct);
        var totalOrders = await db.Orders.AsNoTracking().CountAsync(ct);
        var totalGmvPiasters = orderStats.Values.Sum(x => x.GmvPiasters);
        var totalCommissionPiasters = commissionByStore.Values.Sum();

        var storeSummaries = stores.Select(s =>
        {
            productCounts.TryGetValue(s.Id, out var prodCount);
            orderStats.TryGetValue(s.Id, out var ord);
            commissionByStore.TryGetValue(s.Id, out var comm);
            return new
            {
                storeId = s.Id,
                name = s.Name,
                slug = s.Slug,
                category = s.Category,
                ownerName = s.OwnerName,
                contactEmail = s.ContactEmail,
                contactPhone = s.ContactPhone,
                governorate = s.Governorate,
                productCount = prodCount,
                orderCount = ord?.OrderCount ?? 0,
                gmvPiasters = ord?.GmvPiasters ?? 0L,
                commissionPiasters = comm,
                createdAtUtc = s.CreatedAtUtc
            };
        }).ToList();

        var categoryBreakdown = stores
            .GroupBy(s => s.Category)
            .Select(g => new { category = g.Key, count = g.Count() })
            .OrderByDescending(x => x.count)
            .ToList();

        var storeNameMap = stores.ToDictionary(s => s.Id, s => new { s.Name, s.Slug });

        var recentOrdersRaw = await (
            from o in db.Orders.AsNoTracking()
            join c in db.Customers.AsNoTracking() on o.CustomerId equals c.Id into cj
            from c in cj.DefaultIfEmpty()
            orderby o.CreatedAtUtc descending
            select new
            {
                o.Id,
                o.OrderNumber,
                o.StoreId,
                CustomerName = c != null ? c.FullName : "عميل",
                CustomerPhone = c != null ? c.Phone : "",
                o.TotalPiasters,
                Status = o.Status.ToString(),
                o.CreatedAtUtc
            }
        ).Take(20).ToListAsync(ct);

        var recentOrders = recentOrdersRaw.Select(o =>
        {
            storeNameMap.TryGetValue(o.StoreId, out var st);
            return new
            {
                orderId = o.Id,
                orderNumber = o.OrderNumber,
                storeName = st?.Name ?? "متجر",
                storeSlug = st?.Slug ?? "",
                customerName = o.CustomerName,
                customerPhone = o.CustomerPhone,
                totalPiasters = o.TotalPiasters,
                status = o.Status,
                createdAtUtc = o.CreatedAtUtc
            };
        }).ToList();

        return Ok(new
        {
            totalStores = stores.Count,
            totalMerchants,
            totalProducts,
            totalOrders,
            totalGmvPiasters,
            totalCommissionPiasters,
            commissionRatePercent = 1.0m,
            categoryBreakdown,
            stores = storeSummaries,
            recentOrders
        });
    }

    [HttpGet("users")]
    [Authorize(Policy = SecurityPolicies.RequireAdmin)]
    public async Task<IActionResult> GetUsers(CancellationToken ct)
    {
        var users = await db.Users
            .AsNoTracking()
            .OrderBy(u => u.Email)
            .Select(u => new { u.Id, u.Email, u.FullName, u.EmailConfirmed, u.LockoutEnd })
            .ToListAsync(ct);

        var roleRows = await (
            from ur in db.UserRoles.AsNoTracking()
            join r in db.Roles.AsNoTracking() on ur.RoleId equals r.Id
            where r.Name != null
            select new { ur.UserId, Role = r.Name! }
        ).ToListAsync(ct);

        var rolesByUser = roleRows
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.Role).OrderBy(r => r).ToList());

        var storesByMerchant = await db.Stores
            .AsNoTracking()
            .Select(s => new { s.MerchantId, s.Name, s.Slug })
            .ToDictionaryAsync(x => x.MerchantId, x => x, ct);

        var now = DateTimeOffset.UtcNow;
        var result = users.Select(u =>
        {
            rolesByUser.TryGetValue(u.Id, out var roles);
            storesByMerchant.TryGetValue(u.Id, out var st);
            return new
            {
                userId = u.Id,
                email = u.Email ?? string.Empty,
                fullName = u.FullName,
                emailVerified = u.EmailConfirmed,
                isBlocked = u.LockoutEnd.HasValue && u.LockoutEnd.Value > now,
                roles = roles ?? [],
                storeName = st?.Name,
                storeSlug = st?.Slug
            };
        }).ToList();

        return Ok(result);
    }

    [HttpPost("users/{userId:guid}/admin-role")]
    [Authorize(Policy = SecurityPolicies.RequireAdmin)]
    public async Task<IActionResult> SetAdminRole(Guid userId, [FromBody] SetAdminRoleRequest req, CancellationToken ct)
    {
        var currentUserId = User.GetRequiredMerchantId();
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return NotFound(new { detail = "المستخدم غير موجود." });
        }

        if (user.Id == currentUserId && !req.IsAdmin)
        {
            return BadRequest(new { detail = "لا يمكن سحب صلاحية المشرف من حسابك الحالي." });
        }

        var isCurrentlyAdmin = await userManager.IsInRoleAsync(user, AppRoles.Admin);
        if (req.IsAdmin && !isCurrentlyAdmin)
        {
            await userManager.AddToRoleAsync(user, AppRoles.Admin);
        }
        else if (!req.IsAdmin && isCurrentlyAdmin)
        {
            await userManager.RemoveFromRoleAsync(user, AppRoles.Admin);
        }

        var updatedRoles = await userManager.GetRolesAsync(user);
        return Ok(new { userId = user.Id, roles = updatedRoles });
    }

    [HttpPost("users/{userId:guid}/block")]
    [Authorize(Policy = SecurityPolicies.RequireAdmin)]
    public async Task<IActionResult> SetUserBlocked(Guid userId, [FromBody] SetUserBlockedRequest req, CancellationToken ct)
    {
        var currentUserId = User.GetRequiredMerchantId();
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return NotFound(new { detail = "المستخدم غير موجود." });
        }

        if (user.Id == currentUserId && req.IsBlocked)
        {
            return BadRequest(new { detail = "لا يمكنك حظر حسابك الحالي." });
        }

        if (req.IsBlocked)
        {
            await userManager.SetLockoutEnabledAsync(user, true);
            await userManager.SetLockoutEndDateAsync(user, DateTimeOffset.UtcNow.AddYears(100));
        }
        else
        {
            await userManager.SetLockoutEndDateAsync(user, null);
            await userManager.ResetAccessFailedCountAsync(user);
        }

        return Ok(new { userId = user.Id, isBlocked = req.IsBlocked });
    }
}
