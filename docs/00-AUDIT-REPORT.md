# Storology — Phase 0 Code-First Audit Report

**Date:** 2026-12-27  
**Audited Codebase:** `reference/vibe/storology-v3-main/storology-v3-main` (Next.js 15 / Turborepo / Supabase PostgreSQL)  
**Cross-Checked Against:** `reference/design/Storology first business cycle-project` (22 Arabic RTL screens) and `reference/Storology Business Plan.pdf`  
**Audit Method:** Static code-first inspection of source files, API routes, database migrations, and integration adapters. Existing Markdown "audit/completed" reports in the repo were treated as unverified. **No runtime execution was performed**, so no feature is marked "Works (tested)".

---

## 1. Executive Summary (Plain Language)

The existing `storology-v3-main` repository is a very large prototype (4 apps, 19 shared packages, 867+ API endpoints, 192 database migration files, and ~200 integration adapters) that attempts to cover almost the entire long-term vision at once: multi-vendor marketplaces, B2B, POS, social media management, paid ads, AI themes, mobile app, and 50+ super-admin analytics reports.

However, when we trace the **single core business cycle** (merchant creates store → adds products → enables Paymob → customer buys and pays → order confirmed → shipped → tracked → delivered → merchant sees revenue and 1% commission), **several critical links in the chain are broken**:

- **Online payments (Paymob) cannot complete reliably:** The Paymob integration uses an outdated 3-step API flow, omits required fields (`integration_id` and `merchant_order_id`), never checks whether Paymob returned an HTTP error, lacks Paymob's cryptographic signature check (HMAC-SHA512), reads the webhook payload from the wrong JSON nesting level, and tries to verify payment status by querying Paymob's order ID as if it were a transaction ID—without checking whether the paid amount or currency matches the order.
- **Payment settings are disconnected from checkout:** The merchant Settings screen saves Paymob credentials into one table (`store_payment_methods`), while checkout and webhooks read them from a different table (`installed_apps`) without syncing credentials between the two. Credentials are also stored as plaintext JSON.
- **Inventory can oversell and get corrupted:** Stock is deducted *before* payment using a non-transactional read-then-write clamped at zero. Two customers buying the last item can both succeed. Failed or abandoned payments never return stock, and cancelling an order twice restores stock twice.
- **Checkout lacks double-click protection and can silently grant free shipping:** There is no idempotency key (a double-click creates two orders), and if the shipping rate lookup throws an error, the system silently sets shipping to `0` (free).
- **Product variants are disconnected from checkout:** Merchants can create variants in the admin panel, but the storefront checkout ignores `variant_id` completely.
- **Wallet and commission accounting is split across two conflicting systems:** One writes to SQL tables (`commission_transactions`) and another stores a JSON list inside `stores.settings` capped at 200 entries—meaning after 200 transactions, older orders are evicted, breaking idempotency and refund tracking.
- **Database migrations show heavy drift:** 192 migrations include retroactive "phantom table" and "columns the code writes" patches, plus structural conflicts (such as partitioned `orders` primary keys vs. foreign keys in `shipments`, and free-text `shipments.status`).

**Bottom Line:** Porting the whole Next.js/Supabase codebase is unnecessary and high-risk. The right move is to build a clean, isolated **.NET 11 + React + Astro** solution for the **First End-to-End Business Cycle**, porting the few proven ideas (server-side price calculation, minor-unit money, separate order/payment/shipment statuses, webhook inbound log, rate limiting) while rewriting the broken payment, inventory, shipping, and wallet mechanics cleanly.

---

## 2. Inventory of Everything Built in `reference/vibe`

### 2.1 Applications (`apps/*`)
| App | Role & Stack | Page Routes (`page.tsx`) | API Routes (`route.ts`) |
|---|---|---|---|
| `apps/web` | Next.js Storefront, Marketing, Auth, POS, B2B, Public APIs | ~70+ routes (`(auth)/*`, `/products`, `/cart`, `/checkout`, `/checkout/success`, `/track`, `/account`, `/collections`, `/search`, `/wishlist`, `/pricing`, `/pos`, `/b2b`, `/embed/cart`) | ~116 routes (`/api/orders`, `/api/checkout`, `/api/webhooks/[provider]`, `/api/shipping/rates`, `/api/track`, `/api/stores/[slug]/*`, `/api/products/*`, `/api/pos/*`, `/api/b2b/*`) |
| `apps/admin` | Next.js Merchant Dashboard, Vendor/Affiliate Portals, Embedded Platform Admin | ~160+ routes (`(dashboard)/orders`, `products`, `inventory`, `customers`, `shipping`, `wallet`, `settings/payments`, `settings/shipping`, `appearance`, `app-market`, `marketing`, `analytics`, `social`, `ads`, `(vendor)/*`, `(affiliate)/*`) | **550 routes** across 118 groups (`marketing` 28, `platform-admin` 27, `products` 23, `social` 21, `vendor` 18, `multi-vendor` 18, `app-market` 16, `stores` 14, `orders` 7, `shipping` 6, `wallet` 5, `webhooks` 6, `payment-gateways` 1, `store-payment-methods` 1) |
| `apps/super-admin` | Next.js Platform Operator Console | ~130+ routes (`overview`, `merchants`, `stores`, `orders`, `financial/*`, `commissions/*`, `analytics/reports/*` 50+ pages, `content-policy/*`, `system/*`) | **201 routes** across 44 groups (`platform` 56, `social` 23, `config` 12, `reconciliation` 11, `analytics` 10, `commission` 9) |
| `apps/mobile` | Expo / React Native Merchant App | `(auth)/login`, `(tabs)/index`, `orders`, `products`, `customers`, `settings`, `order/[id]`, `product-new`, `push-setup` | None (calls `apps/admin` APIs via Bearer token) |

### 2.2 Shared Packages (`packages/*` — 19 packages)
`app-runtime`, `auth`, `config`, `currency`, `database`, `email`, `i18n`, `integrations`, `landing-page-templates`, `payments`, `regions`, `sdk-js`, `sdk-python`, `shipping`, `social`, `storefront-theme`, `types`, `ui`, `utils`.

### 2.3 Database & Migrations (`supabase/migrations/*`)
- **192 SQL migration files** (`001_initial_schema.sql` to `20261210010000_orders_base_currency.sql`), plus `rollbacks/`, `scripts/`, `seeds/`, `tests/`.
- Evidence of retroactive schema patching: `073_drop_phantom_tables.sql`, `074_create_phantom_tables.sql` (36 missing tables), `20261021000000_p0_commerce_operations.sql`, `20261021010000_p0_columns_the_code_writes.sql`, `20261029130000_schema_reconciliation.sql`.

### 2.4 Integrations (`packages/integrations/src/*`)
~200+ adapter files spanning `payments` (Paymob, Stripe, Fawry, Kashier, Tap, Moyasar, MyFatoorah, PayTabs, valU, Tabby, Tamara, PayPal, Vodafone Cash, etc.), `shipping` (Aramex, Bosta, Shippify, DHL, FedEx, UPS, EasyPost, etc.), plus `accounting`, `ai`, `analytics`, `ar`, `automation`, `b2b`, `crm`, `pos`, `reviews`, `search`, `social`, `tax`, and `translation`.

---

## 3. Architecture, Data Flow, and Current ERD

### 3.1 Current First-Cycle Data Flow (Showing Breakpoints)

```mermaid
flowchart TD
    M["Merchant (apps/admin)"] -->|"POST /api/store-payment-methods"| SPM["store_payment_methods (plaintext JSONB)"]
    M -->|"POST /api/products & /variants"| PROD["products & product_variants"]

    C["Customer (apps/web)"] -->|"1. POST /api/orders"| ORD_API["apps/web/api/orders"]
    ORD_API -->|"verifyOrderLineItems (ignores variant_id)"| PROD
    ORD_API -->|"shipping quote fails -> 0 EGP"| ORD_API
    ORD_API -->|"createOrder: non-tx stock decrement"| DB_ORD["orders + order_items"]

    C -->|"2. POST /api/checkout"| CHK_API["apps/web/api/checkout"]
    CHK_API -->|"Reads credentials from installed_apps (NOT synced!)"| INST["installed_apps"]
    CHK_API -->|"Legacy 3-step API (no integration_id, no merchant_order_id)"| PAYMOB["Paymob"]

    PAYMOB -->|"POST /api/webhooks/paymob"| WH["webhooks/[provider]/route.ts"]
    WH -->|"No HMAC-SHA512; queries orderId as txnId"| TRUST["webhook-trust.ts"]
    WH -->|"Wrong payload nesting; blind update"| DB_ORD
    WH -->|"Dual commission writes"| WAL["commission_transactions + stores.settings.billing JSONB (cap 200)"]

    M -->|"Fulfillment UI"| SHIP["shipments (free-text status)"]
    CARR["Carrier Webhook"] -->|"Updates shipping_labels ONLY"| LABELS["shipping_labels"]
```

### 3.2 ERD of Tables Touching the First Cycle (`reference/vibe`)

```mermaid
erDiagram
    profiles ||--o{ stores : owns
    stores ||--o{ store_members : has
    stores ||--o{ products : sells
    products ||--o{ product_variants : has
    stores ||--o{ customers : has
    stores ||--o{ orders : receives
    customers ||--o{ orders : places
    orders ||--o{ order_items : contains
    products ||--o{ order_items : referenced_by
    stores ||--o{ store_payment_methods : configures_ui
    stores ||--o{ installed_apps : configures_runtime
    orders ||--o{ shipments : fulfills_ui
    stores ||--o{ shipping_labels : carrier_webhooks
    stores ||--o{ merchant_wallets : sql_wallet
    orders ||--o{ commission_transactions : sql_commission

    stores {
        uuid id PK
        uuid owner_id FK
        text slug UK
        jsonb settings "contains billing.wallet_balance + 200-cap transactions[]"
        bigint billing_version
    }
    products {
        uuid id PK
        uuid store_id FK
        int price "minor units"
        int stock "no CHECK >= 0"
        text status
    }
    product_variants {
        uuid id PK
        uuid product_id FK
        int price
        int stock "drift: route writes stock_quantity"
    }
    orders {
        uuid id PK
        uuid store_id FK
        text order_number
        text status
        text payment_status
        int total "minor units"
        text payment_transaction_id "stores Paymob order ID"
    }
    shipments {
        uuid id PK
        uuid order_id FK
        uuid store_id FK
        text tracking_number
        text status "FREE TEXT - no CHECK"
    }
    webhook_inbound_log {
        uuid id PK
        text provider
        text event_key "SHA-256 of raw body"
        text status
    }
```

---

## 4. Current Business Logic of the Cycle (Step by Step)

1. **Merchant Auth & Store Setup**
   - `apps/admin/src/app/auth/signup/page.tsx:18-19` redirects to `${WEB_APP_URL}/signup`.
   - `apps/web/src/app/(auth)/signup/page.tsx:149` calls `signUp()` via Supabase Auth; DB trigger `handle_new_user` (`supabase/migrations/001_initial_schema.sql:29-45`) creates `public.profiles`.
   - `apps/admin/src/app/api/stores/route.ts:56-120` creates the store via `uniqueStoreSlug()` and `createStore()`.
2. **Products & Variants**
   - `apps/admin/src/app/api/products/route.ts:74-130` creates products, but line `77` checks `requireStoreAccess` instead of `requireStoreWriter` (allowing `staff_viewer` to write).
   - `apps/admin/src/app/api/products/[id]/variants/route.ts:47-89` writes `stock_quantity` and `option_values` to `product_variants` (drifted from `001_initial_schema.sql:171-180` which defines `stock` and `options`). Storefront checkout never reads or accepts `variant_id`.
3. **Payment Settings (Paymob)**
   - `apps/admin/src/app/api/store-payment-methods/route.ts:48-105` upserts plaintext `config` JSONB into `store_payment_methods` and only syncs `is_enabled` (lines `94-100`) to `installed_apps`—never syncing credentials.
   - Storefront config (`apps/web/src/app/api/stores/[slug]/config/route.ts:83-91`), checkout (`apps/web/src/app/api/checkout/route.ts:22-35,161`), and webhook trust (`apps/web/src/lib/webhook-trust.ts:472`) read Paymob credentials exclusively from `installed_apps`.
4. **Storefront Checkout (`POST /api/orders`)**
   - `apps/web/src/app/api/orders/route.ts:49-744` rate-limits per IP (`LIMITS.checkout`: 20/min), validates body with `storefrontOrderSchema`, and calls `verifyOrderLineItems()` (`packages/database/src/queries.ts:2332-2449`) to recalculate prices server-side from `products.price`.
   - Lines `137-155`: calls `buildShippingQuote()` + `pickShippingCents()`; on `catch`, silently sets `serverShipping = 0` (free shipping).
   - No `Idempotency-Key` support anywhere in the 773-line file.
   - Calls `createOrder()` (`packages/database/src/queries.ts:975-1146`): executes separate non-transactional writes to `customers` (L1017), `orders` (L1028), `order_items` (L1123), and decrements `products.stock` immediately via read-then-write clamped at 0 (`Math.max(0, stock - qty)`, L1126-1143).
5. **Paymob Payment Initiation (`POST /api/checkout`)**
   - `apps/web/src/app/api/checkout/route.ts:160-224` loads `installed_apps` config and calls `PaymobIntegration.createPayment()` (`packages/integrations/src/payments/paymob.ts:34-97`).
   - `paymob.ts` uses the legacy 3-step `/auth/tokens` (L14) → `/ecommerce/orders` (L39) → `/acceptance/payment_keys` (L56) → iframe URL (L87). It performs **zero `response.ok` checks**, never sends `merchant_order_id` (L45-51), omits required `integration_id` from `/acceptance/payment_keys` (L62-79), and returns Paymob's **order ID** (`orderData.id`) as `transactionId` (L86), which `checkout/route.ts:211` stores in `orders.payment_transaction_id`.
6. **Paymob Webhook & Trust Verification**
   - `apps/web/src/app/api/webhooks/[provider]/route.ts:23-163` hashes `rawBody` for `webhook_inbound_log` deduplication, calls `verifyInboundWebhook()` (`apps/web/src/lib/webhook-trust.ts:535-571`), and invokes `handlePaymobWebhook()` (L294-311).
   - `webhook-trust.ts:118-125`: `SIGNATURE_RECIPES` has **no Paymob HMAC-SHA512 recipe**.
   - `webhook-trust.ts:269-275` & `webhooks/[provider]/route.ts:295`: read `payload.order?.id || payload.merchant_order_id` instead of Paymob's nested `payload.obj.order.merchant_order_id`, then match Paymob's numeric ID against Storology's UUID `orders.id` (L307).
   - `webhook-trust.ts:483,495`: queries `getTransactionStatus(order.payment_transaction_id)` using Paymob's *order ID* against `/acceptance/transactions/{id}`. `paymob.ts:143-152` expects `data.status` (`'CAPTURE'`, etc.) rather than Paymob's boolean fields (`success`, `pending`). No amount or currency check exists (L442-527).
   - `webhooks/[provider]/route.ts:299-307`: blindly overwrites `orders.status` and `payment_status` with no current-state check.
7. **Shipping & Public Tracking**
   - Merchant fulfillment (`apps/admin/src/app/api/orders/[id]/shipments/[shipmentId]/route.ts:18`) writes free-text `status` to `shipments` (`20261021000000:47`, no `CHECK` constraint).
   - Carrier webhooks (`apps/web/src/app/api/webhooks/[provider]/route.ts:390-439`) update `shipping_labels` only—leaving `shipments` and `orders` untouched.
   - Public tracking (`apps/web/src/app/api/track/route.ts:1-32`) looks up by `(storeId, orderNumber)` without requiring customer phone verification.
8. **Commission & Wallet Ledger**
   - Two parallel systems are invoked on paid/shipped orders (`webhooks/[provider]/route.ts:107-116`):
     1. SQL tables `commission_transactions` + `merchant_wallets` via `triggerOrderCommission()` (`packages/database/src/commission-processor.ts:271-298`).
     2. JSONB ledger inside `stores.settings.billing` via `wallet-ledger.ts:1-626` (`MAX_TX_HISTORY = 200` at L41, L254) using `wallet_cas_write()` RPC.
9. **Merchant Dashboard & Order Cancellation**
   - `apps/admin/src/app/api/orders/[id]/route.ts:150-352` updates status/tracking and enforces Wallet Guard (HTTP 402 if wallet balance < pending commissions). Cancelling restores `products.stock` (L272-302) without guarding against duplicate cancels or pre-orders.

---

## 5. Verification of Preliminary Leads & Feature Status Table

All 7 preliminary leads in Section 3 of the prompt were **CONFIRMED** by code inspection (with additional defects discovered, including missing `integration_id` in `paymob.ts:62-79`, split-brain payment credential storage, and broken variant checkout).

| Feature (First Business Cycle) | Status | Evidence / Reason |
|---|---|---|
| Merchant signup, login & store creation | **Not verified** | Wired via Supabase Auth + `POST /api/stores`; not runtime-tested. |
| Product creation & publishing | **Partial** | Simple product CRUD exists, but `POST /api/products` has RBAC bug (`requireStoreAccess` allows `staff_viewer`). |
| Product variants | **Broken** | Admin CRUD writes drifted column names; storefront checkout (`verifyOrderLineItems`, `createOrder`) ignores `variant_id`. |
| Payment settings (Paymob) | **Broken** | Settings UI writes `store_payment_methods`; checkout/webhooks read `installed_apps` without credential sync; plaintext secrets. |
| Storefront browsing & cart | **Not verified** | Pages and routes exist; not runtime-tested. |
| Checkout (`POST /api/orders`) | **Partial** | Server-side price recalculation works in code, but no idempotency key, stock race/oversell, and failed shipping quote → 0 EGP. |
| Paymob payment initiation | **Broken** | Legacy 3-step API, missing `integration_id` & `merchant_order_id`, no HTTP status checks, saves Paymob order ID as `transactionId`. |
| Paymob webhook & verification | **Broken** | No Paymob HMAC-SHA512, wrong `obj` nesting, matches numeric ID to UUID, re-queries order ID as txn ID, wrong response shape, no amount/currency/state checks. |
| Shipping & tracking | **Partial** | Split between `shipments` (free-text status) and `shipping_labels` (carrier webhooks); tracking lacks phone check. |
| Commission & wallet ledger | **Broken** | Dual conflicting ledgers; JSONB `transactions[]` capped at 200 entries breaks idempotency & refunds. |
| Merchant dashboard & order lifecycle | **Partial** | Order list/detail exists, but duplicate cancel double-restores stock; no SignalR/live updates for this cycle. |

---

## 6. Security, Data-Integrity, Maintainability & Secrets Scan

### Ranked Findings
| Severity | Finding | Location |
|---|---|---|
| **Critical** | Broken Paymob initiation, missing HMAC-SHA512, wrong payload nesting, broken re-query, no amount/currency validation | `packages/integrations/src/payments/paymob.ts:14-153`, `apps/web/src/lib/webhook-trust.ts:118-125,269-275,442-527`, `apps/web/src/app/api/webhooks/[provider]/route.ts:294-311` |
| **Critical** | Inventory overselling race condition, pre-payment deduction without transaction, no restore on payment failure, double-restore on repeat cancel | `packages/database/src/queries.ts:975-1146`, `apps/admin/src/app/api/orders/[id]/route.ts:259-302` |
| **Critical** | Wallet ledger capped at 200 JSONB entries (breaks idempotency & refunds) + dual ledger split | `packages/utils/src/wallet-ledger.ts:41,222,254`, `supabase/migrations/010_commission_based_system.sql` |
| **Critical** | No checkout idempotency key + failed shipping quote silently becomes free shipping (`0`) | `apps/web/src/app/api/orders/route.ts:137-155` |
| **High** | RBAC bypass: `staff_viewer` can create products and shipping labels (`requireStoreAccess` used instead of `requireStoreWriter`) | `apps/admin/src/app/api/products/route.ts:77`, `apps/admin/src/app/api/shipping/labels/route.ts:100` |
| **High** | Merchant payment secrets stored in plaintext JSONB + split-brain between `store_payment_methods` and `installed_apps` | `apps/admin/src/app/api/store-payment-methods/route.ts:62,94-100`, `apps/web/src/app/api/checkout/route.ts:22-35` |
| **High** | Webhook handlers overwrite order status without state-machine guards (late failure can overwrite paid/delivered order) | `apps/web/src/app/api/webhooks/[provider]/route.ts:299-307` |
| **High** | Product variants ignored at checkout; `verifyOrderLineItems` passes through client price when `!product_id` | `packages/database/src/queries.ts:2368-2371`, `packages/utils/src/validation.ts:216-222` |
| **High** | `POS_SESSION_SECRET` falls back to `SUPABASE_SERVICE_ROLE_KEY` if unset | `.env.example:10-13` |
| **Medium** | Migration/schema drift (192 files): partitioned `orders` composite PK vs. `shipments.order_id` FK; `product_variants` column drift; `shipments.status` free text | `supabase/migrations/20260928180000*`, `20261021000000_p0_commerce_operations.sql:43,47` |
| **Medium** | Non-atomic coupon usage increment; silent 0% tax on DB error | `packages/database/src/queries.ts:1199-1213`, `apps/web/src/app/api/orders/route.ts:173-199` |
| **Low** | Large unverified surface area & repo clutter (867+ API routes, ~200 integration stubs, committed test output `.txt` files) | Repository root & `packages/integrations/src/*` |

### Committed Secrets Scan
- **`.env*` files:** Only example templates exist (`.env.example`, `.env.production.example`, `apps/mobile/.env.example`, `apps/super-admin/.env.example`, `e2e/.env.example`). No live `.env` / `.env.local` / `.env.production` files are committed.
- **Hardcoded secrets:** Scanned 4,165 files for JWTs, Supabase service-role keys, Stripe/Paymob keys, AWS keys, GitHub tokens, and private keys. **Zero live secrets found.**
- **Placeholder connection strings (non-secret templates):** `.env.example:18`, `.env.production.example:19`, `docs/audit/PRODUCTION_DATABASE_SETUP_AR.md:46`.

---

## 7. Reuse Table (For Target `.NET 11 + React + Astro` Solution)

| Component / Pattern | Decision | Reason |
|---|---|---|
| Minor-unit money representation (`packages/utils/src/currency.ts`) | **Port and refactor** | Clean integer minor-unit math (piasters for `EGP`). Port concept directly into `Storology.Domain` `Money` value object. |
| Server-side price recalculation (`verifyOrderLineItems`) | **Port and refactor** | Correct security boundary; port into Checkout command handler with variant support and no client-price fallback. |
| Separate `OrderStatus` & `PaymentStatus` | **Port and refactor** | Solid modeling; extend with a third explicit `ShipmentStatus` state machine enforced in domain entities. |
| `webhook_inbound_log` idempotency pattern | **Port and refactor** | Good pattern; combine with Wolverine's durable inbox **and** unique `(Provider, ExternalTransactionId)` business key. |
| Fail-closed rate limiting | **Port and refactor** | Good defense; implement via ASP.NET Core Rate Limiter middleware on login, checkout, tracking, and callbacks. |
| Paymob integration + webhook verification | **Rewrite** | Legacy flow is broken end-to-end. Rewrite cleanly using Paymob's Intention API + Unified Checkout + SHA-512 HMAC + Transaction Inquiry reconciliation. |
| Checkout, order creation & stock reservation | **Rewrite** | Replace non-transactional deduction with atomic reservation (`StockReservation` with expiry, concurrency token/conditional update, idempotency key, release on failure/expiry). |
| Commission & wallet ledger | **Rewrite** | Replace dual-ledger + 200-cap JSONB with append-only `WalletEntry` table, unique `(OrderId, Type)`, 1% of order total including shipping. |
| Shipping & tracking | **Rewrite** | Unify into `Shipment` + `ShipmentEvent` with strict `ShipmentStatus` enum, `IShippingProvider` mock implementation, dev-only simulator, and phone-verified public tracking. |
| Payment settings storage | **Rewrite** | Single `StorePaymentSettings` table with encrypted-at-rest secrets (ASP.NET Core Data Protection) never returned to the browser. |
| Database schema (192 migrations) | **Rewrite** | Start from a clean, normalized EF Core / PostgreSQL schema with strict FKs, unique/check constraints, and concurrency tokens. |
| Multi-vendor, B2B, POS, Social, Ads, AI, Mobile, Super-Admin, COD, Coupons, Multi-currency | **Ignore for now** | Explicitly out of scope for Cycle 1; old platform remains system of record until later migration cycles. |

---

## 8. Gap Analysis Against Design & First-Cycle Scope

| Requirement (Prompt Sec 1 & 5 / Design) | Current `reference/vibe` State | Gap to Close in New Build |
|---|---|---|
| **22 Arabic RTL screens** (`Main` through `Wallet` + 5 `Phone*` layouts) with exact design tokens (`#0B1210`, `#0B6B53`, `#57E3B5`, Readex Pro + IBM Plex Sans Arabic) | Uses generic Next.js Tailwind UI; does not match the 22 `.dc.html` screens | Build clean shared `@storology/ui` tokens & components in Astro SSR (storefront) + React/Vite (dashboard) matching all 17 desktop + 5 mobile views. |
| **Email verification with 6-digit OTP** (`Login.dc.html` + Mailpit in Dev) | Uses default Supabase Auth link/flow | Implement ASP.NET Core Identity + 6-digit expiring OTP sent via SMTP to Mailpit in Development. |
| **Path-based multi-tenancy `/s/{slug}`** | Uses mixed subdomain/query/path routing | Implement strict `/s/{slug}` Astro SSR routes + server-side slug→`StoreId` resolution + 2 seeded isolated demo stores. |
| **Paymob Test Mode (Intention API + HMAC + Inquiry)** | Broken legacy 3-step flow | Implement Intention API, Unified Checkout redirect, SHA-512 HMAC server callback, Transaction Inquiry background job, plus Dev-only `FakePaymentGateway`. |
| **Mock Shipping + Dev Simulator (`Shipping.dc.html`)** | No simulator; split `shipments`/`shipping_labels` | Implement `IShippingProvider` mock, `MSH-yyyyMMdd-####` tracking, Dev-only step-by-step simulator, and auto-complete on `Delivered`. |
| **Phone-verified Public Tracking + Live SignalR** | `/api/track` has no phone check; no SignalR | Require order/tracking code + customer phone; issue signed expiring tracking token for SignalR order group updates. |
| **1% Commission Wallet Ledger (seeded test balance)** | Broken dual-ledger / 200-cap JSONB | Record 1% of order total (including shipping) once per confirmed order in `WalletEntry`, seeded with `+100.00 EGP` test balance. |
| **Realtime Dashboard + HybridCache (Redis)** | No SignalR or Redis HybridCache | Add SignalR hubs (`OrderPlaced`, `PaymentStatusChanged`, `ShipmentStatusChanged`) and `HybridCache` + Redis for catalog/store settings. |
