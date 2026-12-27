# Storology — Demo Script (`DEMO.md`)

> **Status Note:** This script currently runs against `FakePaymentGateway` (Development-only HMAC-SHA512 signed server callback pipeline). Real Paymob Test Mode instructions (Intention API + local HTTPS tunnel) will be added and verified in **Block 7**.

## Demo Scenario (Matching `reference/design` & Prompt Section 14)

1. **Start stack:**
   - `docker compose up -d` (PostgreSQL, Redis, Mailpit)
   - `dotnet run --project backend/src/Storology.Api` (`http://localhost:5000`)
   - `pnpm --dir frontend dev:storefront` (`http://localhost:4321`)
   - `pnpm --dir frontend dev:dashboard` (`http://localhost:5173`)

2. **Customer Journey (`/s/bayt-elqotn`):**
   - Open `http://localhost:4321/s/bayt-elqotn`.
   - Click **تيشيرت قطن مصري** (`350 ج.م`, stock `25` on variant `BQ-TEE-01-L`).
   - Click **اشتري الآن**, increase quantity in Cart to **2** (`700 ج.م` + `60 ج.م` shipping = **`760 ج.م`**).
   - Complete Checkout (`أحمد سامي`, `01012345678`, `القاهرة`, `شارع 9`).
   - On the Payment screen, click **محاكاة نجاح الدفع ✓** (sends an HMAC-SHA512 signed server callback to `POST /api/webhooks/fake`).
   - Observe confirmed order, tracking number **`MSH-yyyyMMdd-####`**, and click **تابع شحنتك الآن**.

3. **Merchant Dashboard (`http://localhost:5173/login`):**
   - Sign in as `mina@baytelqotn.test` / `Storology123!`.
   - Open **الطلبات ولوحة التحكم** → verify order is `مؤكد` (`Confirmed`, per D-06), paid `760 ج.م`, and stock on `BQ-TEE-01-L` dropped from **25 → 23**.
   - Open **المحفظة والعمولات** → verify seeded `+100.00 ج.م`, commission **`−7.60 ج.م`** (1% of `760`), and balance **`92.40 ج.م`**.
   - Open **محاكي الشحن (Dev)** → click **التحديث التالي** 4 times (`PickedUp` → `InTransit` → `OutForDelivery` → `Delivered`).
   - Verify the customer tracking page updates live via SignalR, and the merchant dashboard shows the order **`مكتمل` (`Completed`)**.

4. **Multi-Tenant Isolation Check:**
   - Open `http://localhost:4321/s/demo-store` → verify completely separate catalog (`شنطة ظهر عملية`, `مج حراري ستانلس`) and separate cart.
   - Sign in as `demo@storology.test` / `Storology123!` → verify zero visibility of `بيت القطن`'s orders, products, or shipments.
