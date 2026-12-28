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

        // Seed Platform Owner & Admin accounts
        await SeedPlatformUserAsync("owner@storology.test", "Storology123!", "مالك منصة ستورولوجي", [AppRoles.Owner, AppRoles.Admin], now, ct);
        await SeedPlatformUserAsync("admin@storology.test", "Storology123!", "مدير ستورولوجي", [AppRoles.Admin], now, ct);

        // Demo Merchant 1: بيت القطن (/s/bayt-elqotn)
        await SeedMerchantAndStoreAsync(
            email: "mina@baytelqotn.test",
            password: "Storology123!",
            fullName: "مينا عازر",
            storeName: "بيت القطن",
            slug: "bayt-elqotn",
            category: "ملابس وأزياء",
            tagline: "قطن مصري لكل يوم",
            description: "منتجات قطن مصري 100% بخامات مريحة وتوصيل سريع لكل محافظات مصر.",
            phone: "01000000001",
            flatShippingPiasters: 6_000,
            useFakeGateway: useFakeGateway,
            coverUrl: "/uploads/seed/store-hero.jpg",
            productsFactory: storeId =>
            {
                var p1 = Product.Create(storeId, "تيشيرت قطن مصري", "egyptian-cotton-tee", "تيشيرتات",
                    "تيشيرت قطن مصري 100% وزن 220 جم بقصة مريحة وجودة عالية.", "/uploads/seed/product-tee.jpg", null, true, true, now).Value;
                p1.AddVariant("BQ-TEE-01-L", "L", "أخضر", 35_000, 25, 220);
                p1.AddVariant("BQ-TEE-01-M", "M", "أخضر", 35_000, 15, 220);
                p1.AddVariant("BQ-TEE-01-XL", "XL", "كحلي", 35_000, 10, 220);

                var p2 = Product.Create(storeId, "هودي شتوي", "winter-hoodie", "هوديز",
                    "هودي شتوي ثقيل مبطن قطن للدفء اليومي.", "/uploads/seed/product-hoodie.jpg", null, true, true, now).Value;
                p2.AddVariant("BQ-HD-01-L", "L", "كحلي", 62_000, 12, 520);

                var p3 = Product.Create(storeId, "تيشيرت أطفال", "kids-cotton-tee", "أطفال",
                    "تيشيرت قطن ناعم للأطفال.", "/uploads/seed/product-kids.jpg", null, true, false, now).Value;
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
            category: "إكسسوارات",
            tagline: "إكسسوارات يومية عصرية",
            description: "متجر تجريبي مستقل لإثبات عزل البيانات بين المتاجر.",
            phone: "01100000002",
            flatShippingPiasters: 5_000,
            useFakeGateway: useFakeGateway,
            coverUrl: null,
            productsFactory: storeId =>
            {
                var p1 = Product.Create(storeId, "شنطة ظهر عملية", "everyday-backpack", "شنط",
                    "شنطة ظهر مقاومة للماء مناسبة للعمل والجامعة.", "/uploads/seed/product-backpack.jpg", null, true, true, now).Value;
                p1.AddVariant("DM-BAG-01", "قياسي", "أسود", 48_000, 18, 650);

                var p2 = Product.Create(storeId, "مج حراري ستانلس", "thermal-mug", "إكسسوارات",
                    "يحفظ الحرارة لمدة 8 ساعات.", "/uploads/seed/product-mug.jpg", null, true, false, now).Value;
                p2.AddVariant("DM-MUG-01", "500ml", "أخضر", 19_000, 30, 320);

                return [p1, p2];
            },
            now,
            ct);

        // Demo Merchant 3: صيدلية الشفاء (/s/alshifa-pharmacy) — Pharmacy theme showcase
        await SeedMerchantAndStoreAsync(
            email: "pharmacy@storology.test",
            password: "Storology123!",
            fullName: "د. سارة منصور",
            storeName: "صيدلية الشفاء",
            slug: "alshifa-pharmacy",
            category: "صيدلية",
            tagline: "رعايتك الصحية تصلك حتى باب بيتك",
            description: "منتجات عناية طبية وفيتامينات أصلية 100% بتخزين آمن وتوصيل سريع لكل المحافظات.",
            phone: "01200000003",
            flatShippingPiasters: 4_500,
            useFakeGateway: useFakeGateway,
            coverUrl: null,
            productsFactory: storeId =>
            {
                var p1 = Product.Create(storeId, "فيتامين د3 1000 وحدة", "vitamin-d3-1000", "فيتامينات",
                    "مكمل غذائي لدعم المناعة وصحة العظام — 60 كبسولة.", "/uploads/seed/product-vitamin-d3.jpg", null, true, true, now).Value;
                p1.AddVariant("PH-VD3-60", "60 كبسولة", null, 18_500, 40, 120);

                var p2 = Product.Create(storeId, "غسول وجه طبي لطيف", "gentle-med-cleanser", "عناية بالبشرة",
                    "غسول طبي خالٍ من العطور مناسب للبشرة الحساسة والمختلطة.", "/uploads/seed/product-cleanser.jpg", null, true, true, now).Value;
                p2.AddVariant("PH-CLN-200", "200 مل", null, 24_000, 28, 260);

                var p3 = Product.Create(storeId, "واقي شمس طبي SPF 50+", "medical-sunscreen-50", "عناية بالبشرة",
                    "حماية عالية واسعة الطيف ضد أشعة الشمس بتركيبة خفيفة غير دهنية.", "/uploads/seed/product-sunscreen.jpg", null, true, false, now).Value;
                p3.AddVariant("PH-SUN-50", "50 مل", null, 31_000, 19, 95);

                return [p1, p2, p3];
            },
            now,
            ct);

        // Seed realistic orders/shipments/wallet history for بيت القطن (idempotent: only when store has 0 orders)
        await SeedBaytElqotnDemoOrdersAsync(now, ct);
    }

    private sealed record SeedOrderSpec(
        string OrderNumber,
        string CustomerName,
        string Phone,
        string Governorate,
        string Area,
        int DaysAgo,
        int HoursOffset,
        long SubtotalPiasters,
        string Kind); // "Completed", "InTransit", "Pending", "Cancelled"

    private async Task SeedBaytElqotnDemoOrdersAsync(DateTimeOffset now, CancellationToken ct)
    {
        var store = await db.Stores.FirstOrDefaultAsync(s => s.Slug == "bayt-elqotn", ct);
        if (store is null)
        {
            return;
        }

        if (await db.Orders.AnyAsync(o => o.StoreId == store.Id, ct))
        {
            return;
        }

        var wallet = await db.StoreWallets.FirstOrDefaultAsync(w => w.StoreId == store.Id, ct);
        var product = await db.Products.Include(p => p.Variants)
            .Where(p => p.StoreId == store.Id)
            .OrderBy(p => p.Slug)
            .FirstOrDefaultAsync(ct);

        if (wallet is null || product is null || product.Variants.Count == 0)
        {
            return;
        }

        var variant = product.Variants.First();
        const long shippingFee = 6_000;

        // Exact 18 orders: 9 Completed + 4 InTransit (13 Paid = 7,480 EGP total, 5,330 EGP last 7 days) + 3 Pending + 2 Cancelled
        // 1% commission = 74.80 EGP -> Wallet balance = 100.00 - 74.80 = 25.20 EGP
        var specs = new SeedOrderSpec[]
        {
            // Older than 7 days (4 Completed = 2,150 EGP)
            new("ST-1001", "أحمد محمود", "01011110001", "القاهرة", "مدينة نصر", 11, 2, 62_000, "Completed"),
            new("ST-1002", "سارة علي", "01011110002", "الجيزة", "الدقي", 10, 3, 35_000, "Completed"),
            new("ST-1003", "يوسف حسن", "01011110003", "الإسكندرية", "سموحة", 9, 4, 59_000, "Completed"),
            new("ST-1004", "مريم طارق", "01011110004", "القاهرة", "المعادي", 8, 2, 35_000, "Completed"),

            // Last 7 days (5 Completed + 4 InTransit = 5,330 EGP)
            new("ST-1005", "عمر خالد", "01011110005", "القاهرة", "مصر الجديدة", 6, 5, 35_000, "Completed"),
            new("ST-1006", "نور الدين", "01011110006", "الجيزة", "الشيخ زايد", 5, 4, 62_000, "Completed"),
            new("ST-1007", "هبة سامي", "01011110007", "القاهرة", "التجمع الخامس", 4, 6, 35_000, "Completed"),
            new("ST-1008", "كريم فؤاد", "01011110008", "الإسكندرية", "سيدي جابر", 3, 5, 110_000, "Completed"),
            new("ST-1009", "دينا شريف", "01011110009", "القاهرة", "الزمالك", 2, 7, 42_000, "Completed"),
            new("ST-1012", "علياء حسن", "01011110012", "الجيزة", "المهندسين", 2, 3, 62_000, "Cancelled"),
            new("ST-1010", "طارق نبيل", "01011110010", "القاهرة", "شبرا", 1, 6, 35_000, "InTransit"),
            new("ST-1011", "ياسمين عادل", "01011110011", "المنصورة", "حي الجامعة", 1, 2, 35_000, "InTransit"),

            // Today (6 latest orders shown at the top of Recent Orders)
            new("ST-1013", "ريم وائل", "01011110013", "القاهرة", "المعادي", 0, 6, 35_000, "Cancelled"),
            new("ST-1014", "مصطفى جمال", "01011110014", "الجيزة", "أكتوبر", 0, 5, 90_000, "InTransit"),
            new("ST-1015", "ندى إبراهيم", "01011110015", "القاهرة", "مصر الجديدة", 0, 4, 35_000, "InTransit"),
            new("ST-1016", "خالد يسري", "01011110016", "الإسكندرية", "محطة الرمل", 0, 3, 70_000, "Pending"),
            new("ST-1017", "سلمى حاتم", "01011110017", "القاهرة", "التجمع الأول", 0, 2, 45_000, "Pending"),
            new("ST-1018", "حسام رضا", "01011110018", "الجيزة", "الهرم", 0, 1, 35_000, "Pending")
        };

        var idx = 1;
        foreach (var spec in specs)
        {
            var createdAt = now.AddDays(-spec.DaysAgo).AddHours(-spec.HoursOffset);

            var customer = Customer.Create(
                store.Id,
                spec.CustomerName,
                spec.Phone,
                null,
                null,
                createdAt);
            db.Customers.Add(customer);

            var item = OrderItem.Create(
                store.Id,
                product.Id,
                variant.Id,
                product.Name,
                variant.DisplayLabel,
                variant.Sku,
                spec.SubtotalPiasters,
                1,
                variant.WeightGrams).Value;

            var address = new Domain.ValueObjects.ShippingAddress(
                spec.Governorate,
                spec.Area,
                "شارع النيل الرئيسي",
                "12",
                "3",
                "7",
                null);

            var order = Order.Create(
                store.Id,
                spec.OrderNumber,
                customer.Id,
                [item],
                shippingFee,
                address,
                createdAt).Value;

            var attempt = PaymentAttempt.Create(
                store.Id,
                order.Id,
                "FakePaymentGateway",
                order.TotalPiasters,
                order.Currency,
                createdAt);

            if (spec.Kind is "Completed" or "InTransit")
            {
                var paidAt = createdAt.AddMinutes(3);
                attempt.MarkSucceeded($"FAKE-TX-{spec.OrderNumber}", paidAt);
                order.ApplyVerifiedPayment(attempt.Id, stockSecured: true, paidAt);

                var commissionEntry = wallet.DebitOrderCommission(order.Id, order.OrderNumber, order.TotalPiasters, paidAt);
                db.WalletEntries.Add(commissionEntry);

                var shipment = Shipment.Create(
                    store.Id,
                    order.Id,
                    $"TRK-DEMO-{1000 + idx}",
                    "شحن ستورولوجي السريع",
                    paidAt.AddMinutes(10));

                shipment.TransitionTo(ShipmentStatus.PickedUp, paidAt.AddHours(1));
                order.MarkShipped(paidAt.AddHours(1));
                shipment.TransitionTo(ShipmentStatus.InTransit, paidAt.AddHours(2));

                if (spec.Kind == "Completed")
                {
                    shipment.TransitionTo(ShipmentStatus.OutForDelivery, paidAt.AddHours(12));
                    shipment.TransitionTo(ShipmentStatus.Delivered, paidAt.AddHours(18));
                    order.MarkCompleted(paidAt.AddHours(18));
                }

                shipment.PopDomainEvents();
                db.Shipments.Add(shipment);
            }
            else if (spec.Kind == "Cancelled")
            {
                var failedAt = createdAt.AddMinutes(4);
                attempt.MarkFailed($"FAKE-FAIL-{spec.OrderNumber}", "تم رفض البطاقة", failedAt);
                order.MarkPaymentFailed(failedAt);
                order.CancelExpired(failedAt.AddMinutes(10));
            }

            order.PopDomainEvents();
            attempt.PopDomainEvents();
            db.Orders.Add(order);
            db.PaymentAttempts.Add(attempt);
            idx++;
        }

        await db.SaveChangesAsync(ct);

        // Advance order_number_seq past ST-1018 so future real checkouts never collide
        await db.Database.ExecuteSqlRawAsync(
            "CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1001; " +
            "SELECT setval('order_number_seq', GREATEST(1018, (SELECT last_value FROM order_number_seq)), true);",
            ct);
    }

    private async Task SeedMerchantAndStoreAsync(
        string email,
        string password,
        string fullName,
        string storeName,
        string slug,
        string category,
        string tagline,
        string description,
        string phone,
        long flatShippingPiasters,
        bool useFakeGateway,
        string? coverUrl,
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
            storeName, slug, category, tagline, description, null, coverUrl,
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

    private async Task SeedPlatformUserAsync(
        string email,
        string password,
        string fullName,
        string[] roles,
        DateTimeOffset now,
        CancellationToken ct)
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

        foreach (var role in roles)
        {
            if (!await userManager.IsInRoleAsync(user, role))
            {
                await userManager.AddToRoleAsync(user, role);
            }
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
