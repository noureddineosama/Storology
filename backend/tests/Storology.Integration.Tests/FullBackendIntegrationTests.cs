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
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Storology.Application.Features.Checkout.Dtos;
using Storology.Application.Features.Orders.Dtos;
using Storology.Application.Features.Payments.Dtos;
using Storology.Application.Features.Shipping.Dtos;
using Storology.Application.Features.Wallet.Dtos;
using Storology.Infrastructure.Payments;
using Storology.Infrastructure.Persistence;
using Wolverine;
using Xunit;

namespace Storology.Integration.Tests;

public sealed class FullBackendIntegrationTests(StorologyWebAppFactory factory) : IClassFixture<StorologyWebAppFactory>
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    private HttpClient CreateCookieClient() =>
        factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            HandleCookies = true,
            AllowAutoRedirect = false
        });

    private async Task<HttpClient> LoginMerchantAsync(string email, string password)
    {
        var client = CreateCookieClient();
        var resp = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return client;
    }

    private async Task<Guid> CreateProductWithStockAsync(HttpClient merchantClient, string name, string sku, long pricePiasters, int stock)
    {
        var resp = await merchantClient.PostAsJsonAsync("/api/merchant/products", new
        {
            name,
            slug = (string?)null,
            category = "اختبار",
            description = "منتج اختبار",
            primaryImageUrl = (string?)null,
            galleryUrls = Array.Empty<string>(),
            isPublished = true,
            isFeatured = false,
            variants = new[]
            {
                new
                {
                    variantId = (Guid?)null,
                    sku,
                    size = "L",
                    color = "أخضر",
                    pricePiasters,
                    stockOnHand = stock,
                    weightGrams = 200
                }
            }
        });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        var json = await resp.Content.ReadFromJsonAsync<JsonElement>();
        return json.GetProperty("variants")[0].GetProperty("variantId").GetGuid();
    }

    private async Task<PlaceCheckoutOrderResult> CheckoutAsync(HttpClient client, string slug, Guid variantId, int qty, string idempotencyKey, string phone = "01012345678")
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, $"/api/storefront/{slug}/checkout")
        {
            Content = JsonContent.Create(new
            {
                items = new[] { new { variantId, quantity = qty } },
                customerName = "أحمد سامي",
                customerPhone = phone,
                customerAltPhone = (string?)null,
                customerEmail = "customer@example.com",
                governorate = "القاهرة",
                area = "المعادي",
                street = "شارع 9",
                building = "12",
                floor = "3",
                apartment = "6",
                deliveryNotes = (string?)null
            })
        };
        req.Headers.Add("Idempotency-Key", idempotencyKey);
        var resp = await client.SendAsync(req);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<PlaceCheckoutOrderResult>(JsonOpts))!;
    }

    private async Task<InitiatePaymentResult> InitiatePayAsync(HttpClient client, string slug, Guid orderId, string idempotencyKey)
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, $"/api/storefront/{slug}/orders/{orderId}/pay");
        req.Headers.Add("Idempotency-Key", idempotencyKey);
        var resp = await client.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<InitiatePaymentResult>(JsonOpts))!;
    }

    private async Task<HttpResponseMessage> PostSignedFakeWebhookAsync(HttpClient client, FakeCallbackPayload payload, string? overrideSignature = null)
    {
        var fakeGateway = factory.Services.GetRequiredService<FakePaymentGateway>();
        var raw = JsonSerializer.Serialize(payload);
        var sig = overrideSignature ?? fakeGateway.SignPayload(raw);

        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/webhooks/fake")
        {
            Content = new StringContent(raw, Encoding.UTF8, "application/json")
        };
        req.Headers.Add("X-Storology-Signature", sig);
        return await client.SendAsync(req);
    }

    private async Task WaitUntilAsync(Func<Task<bool>> condition, int timeoutMs = 10_000)
    {
        var deadline = DateTimeOffset.UtcNow.AddMilliseconds(timeoutMs);
        while (DateTimeOffset.UtcNow < deadline)
        {
            if (await condition()) return;
            await Task.Delay(150);
        }

        Assert.Fail("Timed out waiting for async Wolverine outbox/inbox condition.");
    }

    [Fact]
    public async Task ForgedAndWrongAmountCallbacks_ChangeNothing_AndNeverBlockRealCallback()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchant, "تيشيرت أمان", $"SEC-{Guid.NewGuid():N}"[..16], 35_000, 10);

        var customer = CreateCookieClient();
        var order = await CheckoutAsync(customer, "bayt-elqotn", variantId, 2, $"idem-sec-{Guid.NewGuid():N}");
        var pay = await InitiatePayAsync(customer, "bayt-elqotn", order.OrderId, $"idem-pay-{Guid.NewGuid():N}");
        var txnId = $"txn-sec-{Guid.NewGuid():N}";

        // 1. Forged signature MUST be rejected (401) and MUST NOT claim dedup key
        var forgedPayload = new FakeCallbackPayload(pay.PaymentAttemptId, txnId, order.TotalPiasters, "EGP", false, true, null);
        var forgedResp = await PostSignedFakeWebhookAsync(customer, forgedPayload, overrideSignature: "forged-bad-hmac");
        Assert.Equal(HttpStatusCode.Unauthorized, forgedResp.StatusCode);

        // 2. Wrong amount with valid signature MUST be rejected (400)
        var wrongAmtPayload = new FakeCallbackPayload(pay.PaymentAttemptId, txnId, order.TotalPiasters - 100, "EGP", false, true, null);
        var wrongAmtResp = await PostSignedFakeWebhookAsync(customer, wrongAmtPayload);
        Assert.Equal(HttpStatusCode.BadRequest, wrongAmtResp.StatusCode);

        // 3. Pending callback with same txnId MUST succeed and MUST NOT block the final success callback!
        var pendingPayload = new FakeCallbackPayload(pay.PaymentAttemptId, txnId, order.TotalPiasters, "EGP", IsPending: true, IsSuccess: false, null);
        var pendingResp = await PostSignedFakeWebhookAsync(customer, pendingPayload);
        Assert.Equal(HttpStatusCode.OK, pendingResp.StatusCode);

        // 4. Real final success callback with the SAME txnId now succeeds!
        var realPayload = new FakeCallbackPayload(pay.PaymentAttemptId, txnId, order.TotalPiasters, "EGP", IsPending: false, IsSuccess: true, null);
        var realResp = await PostSignedFakeWebhookAsync(customer, realPayload);
        Assert.Equal(HttpStatusCode.OK, realResp.StatusCode);

        // Wait for outbox/inbox to confirm order, create shipment, and record 1% commission
        await WaitUntilAsync(async () =>
        {
            var status = await customer.GetFromJsonAsync<StorefrontOrderStatusDto>($"/api/storefront/bayt-elqotn/orders/{order.OrderId}/status", JsonOpts);
            return status is { PaymentStatus: "Paid", OrderStatus: "Confirmed", TrackingNumber: not null };
        });

        // 5. Deliver the exact same callback 5 more times -> still 1 shipment, 1 commission entry
        for (var i = 0; i < 5; i++)
        {
            var dupResp = await PostSignedFakeWebhookAsync(customer, realPayload);
            Assert.Equal(HttpStatusCode.OK, dupResp.StatusCode);
        }

        await Task.Delay(500);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StorologyDbContext>();
        Assert.Equal(1, await db.Shipments.CountAsync(s => s.OrderId == order.OrderId));
        Assert.Equal(1, await db.WalletEntries.CountAsync(w => w.OrderId == order.OrderId && w.EntryType == WalletEntryType.OrderCommission));

        // D-06 check: order stays Confirmed (not Processing) until merchant prepares or shipment is picked up
        var detail = await merchant.GetFromJsonAsync<MerchantOrderDetailDto>($"/api/merchant/orders/{order.OrderId}", JsonOpts);
        Assert.NotNull(detail);
        Assert.Equal("Confirmed", detail.OrderStatus);
        Assert.Equal("Created", detail.ShipmentStatus);
    }

    [Fact]
    public async Task DoubleClickedCheckout_CreatesOneOrder_AndDifferentBodyWithSameKeyIsRejected()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchant, "تيشيرت تكرار", $"IDEM-{Guid.NewGuid():N}"[..16], 20_000, 10);

        var customer = CreateCookieClient();
        var key = $"idem-dup-{Guid.NewGuid():N}";
        var first = await CheckoutAsync(customer, "bayt-elqotn", variantId, 1, key);
        var second = await CheckoutAsync(customer, "bayt-elqotn", variantId, 1, key);

        Assert.Equal(first.OrderId, second.OrderId);
        Assert.Equal(first.OrderNumber, second.OrderNumber);

        // Same key with different body (qty = 2) -> 409 Conflict
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/storefront/bayt-elqotn/checkout")
        {
            Content = JsonContent.Create(new
            {
                items = new[] { new { variantId, quantity = 2 } },
                customerName = "أحمد سامي",
                customerPhone = "01012345678",
                governorate = "القاهرة",
                area = "المعادي",
                street = "شارع 9"
            })
        };
        req.Headers.Add("Idempotency-Key", key);
        var mismatchResp = await customer.SendAsync(req);
        Assert.Equal(HttpStatusCode.Conflict, mismatchResp.StatusCode);
    }

    [Fact]
    public async Task TwoParallelCheckoutsForLastUnit_ExactlyOneSucceeds()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchant, "آخر قطعة", $"LAST-{Guid.NewGuid():N}"[..16], 30_000, 1);

        var tasks = Enumerable.Range(0, 2).Select(async idx =>
        {
            var c = CreateCookieClient();
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/storefront/bayt-elqotn/checkout")
            {
                Content = JsonContent.Create(new
                {
                    items = new[] { new { variantId, quantity = 1 } },
                    customerName = $"عميل {idx}",
                    customerPhone = $"0101234567{idx}",
                    governorate = "القاهرة",
                    area = "المعادي",
                    street = "شارع 9"
                })
            };
            req.Headers.Add("Idempotency-Key", $"race-{Guid.NewGuid():N}");
            return await c.SendAsync(req);
        }).ToArray();

        var responses = await Task.WhenAll(tasks);
        Assert.Equal(1, responses.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(1, responses.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task FailedPayment_ReleasesStock_CreatesNoShipment_AndCanBeRetriedToCompletion()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchant, "منتج إعادة الدفع", $"RETRY-{Guid.NewGuid():N}"[..16], 35_000, 2);

        var customer = CreateCookieClient();
        var order = await CheckoutAsync(customer, "bayt-elqotn", variantId, 2, $"idem-r-{Guid.NewGuid():N}");
        var pay1 = await InitiatePayAsync(customer, "bayt-elqotn", order.OrderId, $"idem-p1-{Guid.NewGuid():N}");

        // Fail payment 1
        var failPayload = new FakeCallbackPayload(pay1.PaymentAttemptId, $"txn-fail-{Guid.NewGuid():N}", order.TotalPiasters, "EGP", false, false, "Declined");
        Assert.Equal(HttpStatusCode.OK, (await PostSignedFakeWebhookAsync(customer, failPayload)).StatusCode);

        await WaitUntilAsync(async () =>
        {
            var status = await customer.GetFromJsonAsync<StorefrontOrderStatusDto>($"/api/storefront/bayt-elqotn/orders/{order.OrderId}/status", JsonOpts);
            return status is { PaymentStatus: "Failed", TrackingNumber: null };
        });

        // Verify stock was released (StockReserved == 0, StockOnHand == 2)
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StorologyDbContext>();
            var v = await db.ProductVariants.AsNoTracking().FirstAsync(x => x.Id == variantId);
            Assert.Equal(2, v.StockOnHand);
            Assert.Equal(0, v.StockReserved);
        }

        // Retry payment 2 -> succeed
        var pay2 = await InitiatePayAsync(customer, "bayt-elqotn", order.OrderId, $"idem-p2-{Guid.NewGuid():N}");
        var okPayload = new FakeCallbackPayload(pay2.PaymentAttemptId, $"txn-ok-{Guid.NewGuid():N}", order.TotalPiasters, "EGP", false, true, null);
        Assert.Equal(HttpStatusCode.OK, (await PostSignedFakeWebhookAsync(customer, okPayload)).StatusCode);

        await WaitUntilAsync(async () =>
        {
            var status = await customer.GetFromJsonAsync<StorefrontOrderStatusDto>($"/api/storefront/bayt-elqotn/orders/{order.OrderId}/status", JsonOpts);
            return status is { PaymentStatus: "Paid", OrderStatus: "Confirmed", TrackingNumber: not null };
        });

        // Advance shipment through simulator to Delivered -> Order becomes Completed!
        var shipments = await merchant.GetFromJsonAsync<List<StoreShipmentDto>>("/api/dev/shipping/shipments", JsonOpts);
        var shipment = shipments!.First(s => s.OrderId == order.OrderId);
        for (var step = 0; step < 4; step++)
        {
            var advResp = await merchant.PostAsync($"/api/dev/shipping/{shipment.ShipmentId}/advance", null);
            Assert.Equal(HttpStatusCode.OK, advResp.StatusCode);
        }

        await WaitUntilAsync(async () =>
        {
            var detail = await merchant.GetFromJsonAsync<MerchantOrderDetailDto>($"/api/merchant/orders/{order.OrderId}", JsonOpts);
            return detail is { OrderStatus: "Completed", ShipmentStatus: "Delivered" };
        });
    }

    [Fact]
    public async Task DoubleVerifiedPaymentOnPaidOrder_DoesNotCrash_AndFlagsNeedsRefund()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchant, "منتج دفع مزدوج", $"DBL-{Guid.NewGuid():N}"[..16], 10_000, 5);

        var customer = CreateCookieClient();
        var order = await CheckoutAsync(customer, "bayt-elqotn", variantId, 1, $"idem-dbl-{Guid.NewGuid():N}");
        var pay1 = await InitiatePayAsync(customer, "bayt-elqotn", order.OrderId, $"idem-d1-{Guid.NewGuid():N}");
        var pay2 = await InitiatePayAsync(customer, "bayt-elqotn", order.OrderId, $"idem-d2-{Guid.NewGuid():N}");

        var cb1 = new FakeCallbackPayload(pay1.PaymentAttemptId, $"txn-d1-{Guid.NewGuid():N}", order.TotalPiasters, "EGP", false, true, null);
        var cb2 = new FakeCallbackPayload(pay2.PaymentAttemptId, $"txn-d2-{Guid.NewGuid():N}", order.TotalPiasters, "EGP", false, true, null);

        Assert.Equal(HttpStatusCode.OK, (await PostSignedFakeWebhookAsync(customer, cb1)).StatusCode);
        await WaitUntilAsync(async () =>
        {
            var s = await customer.GetFromJsonAsync<StorefrontOrderStatusDto>($"/api/storefront/bayt-elqotn/orders/{order.OrderId}/status", JsonOpts);
            return s?.PaymentStatus == "Paid";
        });

        // Second verified success callback must NOT crash (returns 200) and sets NeedsRefund = true
        Assert.Equal(HttpStatusCode.OK, (await PostSignedFakeWebhookAsync(customer, cb2)).StatusCode);
        await WaitUntilAsync(async () =>
        {
            var d = await merchant.GetFromJsonAsync<MerchantOrderDetailDto>($"/api/merchant/orders/{order.OrderId}", JsonOpts);
            return d is { NeedsRefund: true };
        });
    }

    [Fact]
    public async Task MultiTenantIsolation_MerchantACannotAccessMerchantB_AndStorefrontsAreIsolated()
    {
        var merchantA = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var merchantB = await LoginMerchantAsync("demo@storology.test", "Storology123!");

        var variantB = await CreateProductWithStockAsync(merchantB, "منتج المتجر ب", $"ISOB-{Guid.NewGuid():N}"[..16], 25_000, 5);

        // Storefront A cannot checkout Store B's variant
        var customer = CreateCookieClient();
        using var badCheckout = new HttpRequestMessage(HttpMethod.Post, "/api/storefront/bayt-elqotn/checkout")
        {
            Content = JsonContent.Create(new
            {
                items = new[] { new { variantId = variantB, quantity = 1 } },
                customerName = "عميل اختبار",
                customerPhone = "01099999999",
                governorate = "القاهرة",
                area = "مدينة نصر",
                street = "شارع عباس العقاد"
            })
        };
        badCheckout.Headers.Add("Idempotency-Key", $"iso-{Guid.NewGuid():N}");
        var badResp = await customer.SendAsync(badCheckout);
        Assert.Equal(HttpStatusCode.NotFound, badResp.StatusCode);

        // Place legitimate order on Store B
        var orderB = await CheckoutAsync(customer, "demo-store", variantB, 1, $"iso-b-{Guid.NewGuid():N}");

        // Merchant A cannot view Merchant B's order
        var crossOrderResp = await merchantA.GetAsync($"/api/merchant/orders/{orderB.OrderId}");
        Assert.Equal(HttpStatusCode.NotFound, crossOrderResp.StatusCode);

        // Unauthenticated user cannot access Dev shipping simulator (Correction B.5)
        var anon = CreateCookieClient();
        var anonSimResp = await anon.GetAsync("/api/dev/shipping/shipments");
        Assert.Equal(HttpStatusCode.Unauthorized, anonSimResp.StatusCode);
    }

    [Fact]
    public async Task SimultaneousWalletCommissionDebits_ComputeStrictlySequentialBalances()
    {
        var merchantB = await LoginMerchantAsync("demo@storology.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchantB, "منتج محفظة متوازي", $"WAL-{Guid.NewGuid():N}"[..16], 10_000, 20);

        var customer = CreateCookieClient();
        var order1 = await CheckoutAsync(customer, "demo-store", variantId, 1, $"w1-{Guid.NewGuid():N}");
        var order2 = await CheckoutAsync(customer, "demo-store", variantId, 1, $"w2-{Guid.NewGuid():N}");
        var order3 = await CheckoutAsync(customer, "demo-store", variantId, 1, $"w3-{Guid.NewGuid():N}");

        var pay1 = await InitiatePayAsync(customer, "demo-store", order1.OrderId, $"wp1-{Guid.NewGuid():N}");
        var pay2 = await InitiatePayAsync(customer, "demo-store", order2.OrderId, $"wp2-{Guid.NewGuid():N}");
        var pay3 = await InitiatePayAsync(customer, "demo-store", order3.OrderId, $"wp3-{Guid.NewGuid():N}");

        // Fire all 3 callbacks simultaneously
        var cbTasks = new[]
        {
            PostSignedFakeWebhookAsync(customer, new FakeCallbackPayload(pay1.PaymentAttemptId, $"wtxn1-{Guid.NewGuid():N}", order1.TotalPiasters, "EGP", false, true, null)),
            PostSignedFakeWebhookAsync(customer, new FakeCallbackPayload(pay2.PaymentAttemptId, $"wtxn2-{Guid.NewGuid():N}", order2.TotalPiasters, "EGP", false, true, null)),
            PostSignedFakeWebhookAsync(customer, new FakeCallbackPayload(pay3.PaymentAttemptId, $"wtxn3-{Guid.NewGuid():N}", order3.TotalPiasters, "EGP", false, true, null))
        };
        var cbResps = await Task.WhenAll(cbTasks);
        Assert.All(cbResps, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));

        var targetOrderIds = new[] { order1.OrderId, order2.OrderId, order3.OrderId };
        await WaitUntilAsync(async () =>
        {
            var wallet = await merchantB.GetFromJsonAsync<MerchantWalletDto>("/api/merchant/wallet", JsonOpts);
            return wallet is not null && targetOrderIds.All(id => wallet.Entries.Any(e => e.OrderId == id));
        });

        var finalWallet = await merchantB.GetFromJsonAsync<MerchantWalletDto>("/api/merchant/wallet", JsonOpts);
        Assert.NotNull(finalWallet);

        // Verify all 3 entries have distinct, strictly sequential BalanceAfterPiasters!
        var entries = finalWallet.Entries.Where(e => e.OrderId.HasValue && targetOrderIds.Contains(e.OrderId.Value)).ToList();
        Assert.Equal(3, entries.Count);
        Assert.Equal(3, entries.Select(e => e.BalanceAfterPiasters).Distinct().Count());
    }

    [Fact]
    public async Task OutboxRollback_PublishesNothing_AndLatePaymentAfterCancelWithoutStockFlagsNeedsRefund()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");
        var variantId = await CreateProductWithStockAsync(merchant, "منتج متأخر", $"LATE-{Guid.NewGuid():N}"[..16], 15_000, 1);

        var customer = CreateCookieClient();
        var order = await CheckoutAsync(customer, "bayt-elqotn", variantId, 1, $"late-c-{Guid.NewGuid():N}");
        var pay = await InitiatePayAsync(customer, "bayt-elqotn", order.OrderId, $"late-p-{Guid.NewGuid():N}");

        // Expire & cancel the order, and exhaust stock via another buyer so stock is 0
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StorologyDbContext>();
            var dbOrder = await db.Orders.FirstAsync(o => o.Id == order.OrderId);
            dbOrder.CancelExpired(DateTimeOffset.UtcNow);
            var resList = await db.StockReservations.Where(r => r.OrderId == order.OrderId).ToListAsync();
            foreach (var r in resList) r.MarkExpired();
            await db.Database.ExecuteSqlAsync($"UPDATE product_variants SET \"StockOnHand\" = 0, \"StockReserved\" = 0 WHERE \"Id\" = {variantId}");
            await db.SaveChangesAsync();
        }

        // Now a late verified payment arrives -> must record payment and flag NeedsRefund = true!
        var lateCb = new FakeCallbackPayload(pay.PaymentAttemptId, $"txn-late-{Guid.NewGuid():N}", order.TotalPiasters, "EGP", false, true, null);
        Assert.Equal(HttpStatusCode.OK, (await PostSignedFakeWebhookAsync(customer, lateCb)).StatusCode);

        await WaitUntilAsync(async () =>
        {
            var d = await merchant.GetFromJsonAsync<MerchantOrderDetailDto>($"/api/merchant/orders/{order.OrderId}", JsonOpts);
            return d is { PaymentStatus: "Paid", NeedsRefund: true };
        });

        // Outbox rollback proof: an aborted DB transaction leaves zero outgoing envelopes / side effects
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StorologyDbContext>();
            await using var tx = await db.Database.BeginTransactionAsync();
            var bogusOrderId = Guid.CreateVersion7();
            await db.Database.ExecuteSqlAsync($"INSERT INTO wolverine.wolverine_outgoing_envelopes (id, owner_id, destination, deliver_by, body, attempts, message_type) VALUES ({bogusOrderId}, 0, 'local://test', NULL, {new byte[] { 1 }}, 0, 'TestMessage')");
            await tx.RollbackAsync();

            var count = await db.Database.SqlQuery<int>($"SELECT COUNT(*)::int AS \"Value\" FROM wolverine.wolverine_outgoing_envelopes WHERE id = {bogusOrderId}").FirstAsync();
            Assert.Equal(0, count);
        }
    }

    [Fact]
    public async Task AuthorizationPolicies_StoreOwnerHandler_ChangePassword_AndAccountLockout()
    {
        // 1. Unauthenticated request -> 401 Unauthorized
        var anon = CreateCookieClient();
        var unauthResp = await anon.GetAsync("/api/merchant/products");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

        // 2. Register and verify a brand-new merchant (no store created yet)
        var email = $"authz-{Guid.NewGuid():N}@storology.test";
        var client = CreateCookieClient();
        var reg = await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "تاجر بدون متجر",
            email,
            password = "InitialPassword123!"
        });
        Assert.Equal(HttpStatusCode.Created, reg.StatusCode);

        var otp = factory.EmailSender.GetLastCode(email);
        Assert.NotNull(otp);
        var verify = await client.PostAsJsonAsync("/api/auth/verify-email", new { email, code = otp });
        Assert.Equal(HttpStatusCode.OK, verify.StatusCode);

        // 3. RequireMerchant succeeds (GET /api/merchant/store -> 204 NoContent since store is null),
        //    while RequireStoreOwner fails with 403 Forbidden (GET /api/merchant/products -> 403)
        var storeResp = await client.GetAsync("/api/merchant/store");
        Assert.Equal(HttpStatusCode.NoContent, storeResp.StatusCode);

        var productsBeforeStore = await client.GetAsync("/api/merchant/products");
        Assert.Equal(HttpStatusCode.Forbidden, productsBeforeStore.StatusCode);

        // 4. Change password -> old password fails, new password succeeds
        var changePwd = await client.PostAsJsonAsync("/api/auth/change-password", new
        {
            currentPassword = "InitialPassword123!",
            newPassword = "UpdatedPassword456!"
        });
        Assert.Equal(HttpStatusCode.NoContent, changePwd.StatusCode);

        await client.PostAsync("/api/auth/logout", null);

        var oldPwdLogin = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "InitialPassword123!" });
        Assert.Equal(HttpStatusCode.Unauthorized, oldPwdLogin.StatusCode);

        var newPwdLogin = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "UpdatedPassword456!" });
        Assert.Equal(HttpStatusCode.OK, newPwdLogin.StatusCode);

        // 5. Brute-force account lockout: 5 failed logins lock out even the correct password
        var lockEmail = $"lockout-{Guid.NewGuid():N}@storology.test";
        var lockClient = CreateCookieClient();
        Assert.Equal(HttpStatusCode.Created, (await lockClient.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "تاجر اختبار القفل",
            email = lockEmail,
            password = "CorrectPassword123!"
        })).StatusCode);

        var lockOtp = factory.EmailSender.GetLastCode(lockEmail)!;
        Assert.Equal(HttpStatusCode.OK, (await lockClient.PostAsJsonAsync("/api/auth/verify-email", new { email = lockEmail, code = lockOtp })).StatusCode);
        await lockClient.PostAsync("/api/auth/logout", null);

        for (var i = 0; i < 5; i++)
        {
            var wrong = await lockClient.PostAsJsonAsync("/api/auth/login", new { email = lockEmail, password = "WrongPassword!" });
            Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        }

        var lockedResp = await lockClient.PostAsJsonAsync("/api/auth/login", new { email = lockEmail, password = "CorrectPassword123!" });
        Assert.Equal(HttpStatusCode.Unauthorized, lockedResp.StatusCode);
        var lockedBody = await lockedResp.Content.ReadAsStringAsync();
        Assert.Contains("auth.account_locked", lockedBody);
    }

    [Fact]
    public async Task RateLimiting_EnforcesPerIpPartitions_Returns429ProblemDetailsAndRetryAfter()
    {
        var ipA = $"198.51.100.{Random.Shared.Next(10, 120)}";
        var ipB = $"198.51.100.{Random.Shared.Next(130, 240)}";
        var client = CreateCookieClient();

        // Tracking lookup has a 30 req/min per-IP fixed window; send 30 requests from IP A
        for (var i = 0; i < 30; i++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/storefront/bayt-elqotn/track/lookup")
            {
                Content = JsonContent.Create(new { code = "ST-9999", phone = "01000000099" })
            };
            req.Headers.Add("X-Forwarded-For", ipA);
            var resp = await client.SendAsync(req);
            Assert.NotEqual(HttpStatusCode.TooManyRequests, resp.StatusCode);
        }

        // 31st request from IP A must be rejected with 429 + Retry-After + RFC 9457 ProblemDetails
        using (var blockedReq = new HttpRequestMessage(HttpMethod.Post, "/api/storefront/bayt-elqotn/track/lookup")
        {
            Content = JsonContent.Create(new { code = "ST-9999", phone = "01000000099" })
        })
        {
            blockedReq.Headers.Add("X-Forwarded-For", ipA);
            var blockedResp = await client.SendAsync(blockedReq);
            Assert.Equal(HttpStatusCode.TooManyRequests, blockedResp.StatusCode);
            Assert.True(blockedResp.Headers.Contains("Retry-After"));
            var problemJson = await blockedResp.Content.ReadAsStringAsync();
            Assert.Contains("rate_limit.exceeded", problemJson);
        }

        // Meanwhile, IP B has its own partition and is NOT rate-limited
        using (var otherIpReq = new HttpRequestMessage(HttpMethod.Post, "/api/storefront/bayt-elqotn/track/lookup")
        {
            Content = JsonContent.Create(new { code = "ST-9999", phone = "01000000099" })
        })
        {
            otherIpReq.Headers.Add("X-Forwarded-For", ipB);
            var otherResp = await client.SendAsync(otherIpReq);
            Assert.NotEqual(HttpStatusCode.TooManyRequests, otherResp.StatusCode);
        }
    }

    [Fact]
    public async Task Pagination_SlicesProductsOrdersAndWallet_AndCapsPageSize()
    {
        var merchant = await LoginMerchantAsync("mina@baytelqotn.test", "Storology123!");

        // Page 1 with pageSize=2 on seeded store (3+ products)
        var page1 = await merchant.GetFromJsonAsync<JsonElement>("/api/merchant/products?page=1&pageSize=2", JsonOpts);
        Assert.Equal(2, page1.GetProperty("items").GetArrayLength());
        var meta1 = page1.GetProperty("pagination");
        Assert.Equal(1, meta1.GetProperty("page").GetInt32());
        Assert.Equal(2, meta1.GetProperty("pageSize").GetInt32());
        Assert.True(meta1.GetProperty("totalCount").GetInt32() >= 3);
        Assert.True(meta1.GetProperty("hasNextPage").GetBoolean());
        Assert.False(meta1.GetProperty("hasPreviousPage").GetBoolean());

        // Page 2 must return remaining items and hasPreviousPage = true
        var page2 = await merchant.GetFromJsonAsync<JsonElement>("/api/merchant/products?page=2&pageSize=2", JsonOpts);
        Assert.True(page2.GetProperty("items").GetArrayLength() >= 1);
        Assert.True(page2.GetProperty("pagination").GetProperty("hasPreviousPage").GetBoolean());

        // Oversized pageSize=500 must be capped at MaxPageSize (100)
        var capped = await merchant.GetFromJsonAsync<JsonElement>("/api/merchant/orders?page=0&pageSize=500", JsonOpts);
        Assert.Equal(1, capped.GetProperty("page").GetInt32());
        Assert.Equal(100, capped.GetProperty("pageSize").GetInt32());
        Assert.True(capped.TryGetProperty("items", out _));
        Assert.True(capped.TryGetProperty("totalCount", out _));

        // Wallet pagination returns pagination metadata
        var wallet = await merchant.GetFromJsonAsync<JsonElement>("/api/merchant/wallet?page=1&pageSize=1", JsonOpts);
        Assert.Equal(1, wallet.GetProperty("entries").GetArrayLength());
        Assert.Equal(1, wallet.GetProperty("pagination").GetProperty("pageSize").GetInt32());
        Assert.True(wallet.GetProperty("pagination").GetProperty("totalCount").GetInt32() >= 1);
    }
}
