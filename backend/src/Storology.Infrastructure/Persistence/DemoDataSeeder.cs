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
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.Persistence;

public sealed class DemoDataSeeder(
    StorologyDbContext db,
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager,
    IClock clock)
{
    public async Task SeedAsync(bool useFakeGateway, CancellationToken ct = default)
    {
        var now = clock.UtcNow;

        foreach (var roleName in AppRoles.All)
        {
            if (!await roleManager.RoleExistsAsync(roleName))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(roleName));
            }
        }

        // Seed Platform Admin account for Admin-policy endpoints
        await SeedAdminAsync("admin@storology.test", "Storology123!", "مدير ستورولوجي", now, ct);

        // Demo Merchant 1: بيت القطن (/s/bayt-elqotn)
        await SeedMerchantAndStoreAsync(
            email: "mina@baytelqotn.test",
            password: "Storology123!",
            fullName: "مينا عازر",
            storeName: "بيت القطن",
            slug: "bayt-elqotn",
            tagline: "قطن مصري لكل يوم",
            description: "منتجات قطن مصري 100% بخامات مريحة وتوصيل سريع لكل محافظات مصر.",
            phone: "01000000001",
            flatShippingPiasters: 6_000,
            useFakeGateway: useFakeGateway,
            productsFactory: storeId =>
            {
                var p1 = Product.Create(storeId, "تيشيرت قطن مصري", "egyptian-cotton-tee", "تيشيرتات",
                    "تيشيرت قطن مصري 100% وزن 220 جم بقصة مريحة وجودة عالية.", null, null, true, true, now).Value;
                p1.AddVariant("BQ-TEE-01-L", "L", "أخضر", 35_000, 25, 220);
                p1.AddVariant("BQ-TEE-01-M", "M", "أخضر", 35_000, 15, 220);
                p1.AddVariant("BQ-TEE-01-XL", "XL", "كحلي", 35_000, 10, 220);

                var p2 = Product.Create(storeId, "هودي شتوي", "winter-hoodie", "هوديز",
                    "هودي شتوي ثقيل مبطن قطن للدفء اليومي.", null, null, true, true, now).Value;
                p2.AddVariant("BQ-HD-01-L", "L", "كحلي", 62_000, 12, 520);

                var p3 = Product.Create(storeId, "تيشيرت أطفال", "kids-cotton-tee", "أطفال",
                    "تيشيرت قطن ناعم للأطفال.", null, null, true, false, now).Value;
                p3.AddVariant("BQ-KD-01-S", "S", "أبيض", 22_000, 0, 150);

                return [p1, p2, p3];
            },
            now,
            ct);

        // Demo Merchant 2: متجر ديمو (/s/demo-store) for strict multi-tenant isolation proof
        await SeedMerchantAndStoreAsync(
            email: "demo@storology.test",
            password: "Storology123!",
            fullName: "تاجر تجريبي",
            storeName: "متجر ديمو",
            slug: "demo-store",
            tagline: "إكسسوارات يومية عصرية",
            description: "متجر تجريبي مستقل لإثبات عزل البيانات بين المتاجر.",
            phone: "01100000002",
            flatShippingPiasters: 5_000,
            useFakeGateway: useFakeGateway,
            productsFactory: storeId =>
            {
                var p1 = Product.Create(storeId, "شنطة ظهر عملية", "everyday-backpack", "شنط",
                    "شنطة ظهر مقاومة للماء مناسبة للعمل والجامعة.", null, null, true, true, now).Value;
                p1.AddVariant("DM-BAG-01", "قياسي", "أسود", 48_000, 18, 650);

                var p2 = Product.Create(storeId, "مج حراري ستانلس", "thermal-mug", "إكسسوارات",
                    "يحفظ الحرارة لمدة 8 ساعات.", null, null, true, false, now).Value;
                p2.AddVariant("DM-MUG-01", "500ml", "أخضر", 19_000, 30, 320);

                return [p1, p2];
            },
            now,
            ct);
    }

    private async Task SeedMerchantAndStoreAsync(
        string email,
        string password,
        string fullName,
        string storeName,
        string slug,
        string tagline,
        string description,
        string phone,
        long flatShippingPiasters,
        bool useFakeGateway,
        Func<Guid, IReadOnlyList<Product>> productsFactory,
        DateTimeOffset now,
        CancellationToken ct)
    {
        if (await db.Stores.AnyAsync(s => s.Slug == slug, ct))
        {
            var existingUser = await userManager.FindByEmailAsync(email);
            if (existingUser is not null && !await userManager.IsInRoleAsync(existingUser, AppRoles.Merchant))
            {
                await userManager.AddToRoleAsync(existingUser, AppRoles.Merchant);
            }
            return;
        }

        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser
            {
                Id = Guid.CreateVersion7(),
                UserName = email,
                Email = email,
                EmailConfirmed = true,
                FullName = fullName
            };
            await userManager.CreateAsync(user, password);
        }

        if (!await userManager.IsInRoleAsync(user, AppRoles.Merchant))
        {
            await userManager.AddToRoleAsync(user, AppRoles.Merchant);
        }

        var merchant = await db.Merchants.FirstOrDefaultAsync(m => m.Id == user.Id, ct);
        if (merchant is null)
        {
            merchant = Merchant.Create(user.Id, email, fullName, now);
            merchant.MarkVerifiedForSeed();
            db.Merchants.Add(merchant);
        }

        var store = Store.Create(user.Id, storeName, slug, fullName, email, phone, flatShippingPiasters, now).Value;
        store.UpdateProfile(
            storeName, slug, "ملابس وأزياء", tagline, description, null, null,
            fullName, email, phone, phone, "القاهرة", "المعادي، القاهرة",
            flatShippingPiasters, "2 إلى 4 أيام عمل", "استبدال واسترجاع خلال 14 يومًا.", "نحافظ على خصوصية بياناتك.", now);
        db.Stores.Add(store);

        db.StorePaymentSettings.Add(StorePaymentSettings.CreateDefault(store.Id, useFakeGateway, now));

        var (wallet, seedEntry) = StoreWallet.CreateWithSeedBalance(store.Id, 10_000, now);
        db.StoreWallets.Add(wallet);
        db.WalletEntries.Add(seedEntry);

        foreach (var product in productsFactory(store.Id))
        {
            db.Products.Add(product);
        }

        await db.SaveChangesAsync(ct);
    }

    private async Task SeedAdminAsync(string email, string password, string fullName, DateTimeOffset now, CancellationToken ct)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser
            {
                Id = Guid.CreateVersion7(),
                UserName = email,
                Email = email,
                EmailConfirmed = true,
                FullName = fullName
            };
            await userManager.CreateAsync(user, password);
        }

        if (!await userManager.IsInRoleAsync(user, AppRoles.Admin))
        {
            await userManager.AddToRoleAsync(user, AppRoles.Admin);
        }

        if (!await db.Merchants.AnyAsync(m => m.Id == user.Id, ct))
        {
            var merchant = Merchant.Create(user.Id, email, fullName, now);
            merchant.MarkVerifiedForSeed();
            db.Merchants.Add(merchant);
            await db.SaveChangesAsync(ct);
        }
    }
}
