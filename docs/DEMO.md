# Storology — Demo Script (`DEMO.md`)

> **Status Note:** End-to-end automated tests use `FakePaymentGateway` (Development-only HMAC-SHA512 signed server callback pipeline). Real **Paymob Test Mode** (`PaymobPaymentGateway` — Intention API, Unified Checkout, 20-field SHA-512 HMAC, Transaction Inquiry) is implemented behind `IPaymentGateway` and ready for live Test Mode verification below. Until a real Paymob Test Mode payment is executed with your test keys, payment is reported as **"tested with fake gateway & unit HMAC tests only"**.

## Real Paymob Test Mode Setup (Local HTTPS Tunnel)

1. Expose the local API (`http://localhost:5000`) over HTTPS using **Cloudflare Tunnel** or **ngrok**:
   ```powershell
   cloudflared tunnel --url http://localhost:5000
   # or: ngrok http 5000
   ```
2. Set `Urls__PublicApiBaseUrl` in `.env` to your public tunnel URL (e.g. `https://<tunnel-host>`).
3. In the **Paymob Egypt Dashboard (Test Mode)**:
   - Copy `Public Key`, `Secret Key`, `HMAC Secret`, and `Card Integration ID`.
   - Set **Transaction Processed Callback** to `https://<tunnel-host>/api/webhooks/paymob`.
4. In Storology Merchant Dashboard → **وسائل الدفع** (`/payments`):
   - Uncheck `Dev FakePaymentGateway`.
   - Enter your Paymob Test Mode keys (encrypted at rest via ASP.NET Core Data Protection) and click **حفظ إعدادات الدفع**.
5. Run the **760 EGP** demo below using a Paymob Test Mode card and verify:
   - Server callback hits `/api/webhooks/paymob` with valid SHA-512 HMAC.
   - Order confirms, stock drops **25 → 23**, shipment `MSH-yyyyMMdd-####` is created, and wallet records **−7.60 ج.م** commission (**92.40 ج.م** remaining).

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
