# Storology — Phase 1 Master Build Plan (First End-to-End Business Cycle)

**Date:** 2026-12-27  
**Target Stack:** .NET 11 (STS), C# 15, ASP.NET Core Minimal APIs, EF Core, PostgreSQL, Wolverine 7 (CQRS + Durable Local Queues + EF Core Outbox/Inbox), FluentValidation, SignalR, HybridCache + Redis, ASP.NET Core Identity + Mailpit, Astro SSR (Storefront) + React/TypeScript/Vite (Dashboard & Islands), pnpm workspace, Docker Compose.  
**Verified Local Toolchain:** `.NET SDK 11.0.100`, `Node v24.18.0`, `pnpm 11.20.0`, `Docker 29.10.1`.

---

## 1. Solution Tree

```
d:\Projects_.net\Storology\
├── docker-compose.yml                # postgres, redis, mailpit, api, storefront, dashboard
├── .env.example
├── README.md
├── docs/
│   ├── 00-AUDIT-REPORT.md
│   ├── 00-AUDIT-REPORT.ar.md
│   ├── 01-PLAN.md
│   ├── DECISIONS.md
│   ├── ROADMAP.md
│   ├── PROGRESS.md
│   ├── DEMO.md
│   └── 02-DELIVERY-REPORT.ar.md
├── reference/                        # READ-ONLY (never modified)
├── backend/
│   ├── Storology.sln
│   ├── Directory.Build.props         # net11.0, Nullable=enable, TreatWarningsAsErrors=true, Analyzers
│   ├── Directory.Packages.props      # Central Package Management (pinned versions)
│   ├── .editorconfig
│   ├── src/
│   │   ├── Storology.Common/         # Result<T>, Error, PagedResult<T>, IClock, Guard
│   │   ├── Storology.Domain/         # Entities, ValueObjects (Money, Slug), DomainEvents, StateMachines
│   │   ├── Storology.Application/    # Features/{Identity,Stores,Catalog,Checkout,Orders,Payments,Shipping,Wallet}/{Commands,Queries,Events}, Ports, DTOs, Validators
│   │   ├── Storology.Infrastructure/ # EF Core DbContext + Migrations, Repositories, QueryServices, UnitOfWork+Wolverine7 Outbox/Inbox, Paymob + FakePaymentGateway, MockShippingProvider, HybridCache+Redis, DataProtection, Email(Mailpit), Local File Storage
│   │   └── Storology.Api/            # Minimal API Endpoints, Identity+Cookies+CSRF, SignalR Hubs, RateLimiting, ProblemDetails, OpenTelemetry+Serilog, Program.cs composition root
│   └── tests/
│       ├── Storology.Domain.Tests/
│       ├── Storology.Application.Tests/
│       ├── Storology.Integration.Tests/   # xUnit + Testcontainers (PostgreSQL + Redis)
│       └── Storology.Architecture.Tests/  # NetArchTest dependency & layer enforcement
└── frontend/
    ├── package.json                  # pnpm workspace root
    ├── pnpm-workspace.yaml
    ├── packages/
    │   ├── config/                   # Shared tsconfig, eslint (with feature-boundary rules)
    │   ├── api-client/               # OpenAPI-generated TypeScript types & typed fetch client
    │   └── ui/                       # Design tokens (#0B1210, #0B6B53, #57E3B5, Readex Pro, IBM Plex Sans Arabic) + reusable RTL components (Button, Field, Card, StatusBadge, Stepper, Timeline, DataTable, StatTile, ProductCard, EmptyState)
    ├── apps/
    │   ├── storefront/               # Astro SSR + React islands (/s/{slug}/* + / landing + /track)
    │   │   └── src/{app,features,shared}
    │   └── dashboard/                # React + Vite SPA (/login, /setup, /products, /products/:id, /payments, /orders, /orders/:id, /shipping, /wallet)
    │       └── src/{app,features,shared}
    └── e2e/                          # Playwright full-cycle E2E suite (desktop + 390x844 mobile)
```

---

## 2. Database ERD (PostgreSQL / EF Core)

All money columns are `BIGINT` in integer piasters (`EGP`). All timestamps are `timestamptz` (UTC). Every merchant-owned table carries `store_id` with composite indexes and strict server-side scoping.

```mermaid
erDiagram
    merchants ||--o| stores : owns
    stores ||--o| store_payment_settings : configures
    stores ||--o{ products : has
    products ||--o{ product_variants : has
    product_variants ||--o{ stock_reservations : reserves
    stores ||--o{ customers : has
    stores ||--o{ orders : receives
    customers ||--o{ orders : places
    orders ||--o{ order_items : contains
    orders ||--o{ stock_reservations : holds
    orders ||--o{ payment_attempts : initiates
    payment_attempts ||--o{ payment_callbacks : receives
    orders ||--o| shipments : fulfills
    shipments ||--o{ shipment_events : logs
    stores ||--o{ wallet_entries : ledger
    orders ||--o| wallet_entries : commission
    stores ||--o{ idempotency_records : deduplicates

    merchants {
        uuid id PK
        text email UK
        text full_name
        bool email_confirmed
        text verification_code_hash
        int verification_failed_attempts "max 5 per code"
        timestamptz verification_code_expires_at
    }
    stores {
        uuid id PK
        uuid merchant_id FK_UK
        text name
        text slug UK
        text category
        text tagline
        text description
        text logo_url
        text cover_url
        text contact_email
        text contact_phone
        text whatsapp
        text governorate
        text pickup_address
        bigint flat_shipping_fee_piasters "CHECK >= 0"
        text currency "EGP"
        text delivery_eta
        uint xmin "concurrency token"
    }
    products {
        uuid id PK
        uuid store_id FK
        text name
        text slug "UK(store_id, slug)"
        text category
        text description
        text primary_image_url
        jsonb gallery_urls
        bool is_published
        bool is_deleted
        uint xmin
    }
    product_variants {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        text sku "UK(store_id, sku)"
        text size
        text color
        bigint price_piasters "CHECK > 0"
        int stock_on_hand "CHECK >= 0"
        int stock_reserved "CHECK >= 0"
        int weight_grams
        uint xmin "concurrency token"
    }
    stock_reservations {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid variant_id FK
        int quantity "CHECK > 0"
        text status "Active|Committed|Released|Expired"
        timestamptz expires_at
    }
    customers {
        uuid id PK
        uuid store_id FK
        text full_name
        text phone "IX(store_id, phone)"
        text alt_phone
        text email
    }
    orders {
        uuid id PK
        uuid store_id FK
        text order_number "UK(store_id, order_number)"
        uuid customer_id FK
        text order_status "PendingPayment|Confirmed|Processing|Shipped|Completed|Cancelled"
        text payment_status "Pending|Paid|Failed"
        bool needs_refund
        bigint subtotal_piasters
        bigint shipping_fee_piasters
        bigint total_piasters
        text currency "EGP"
        jsonb shipping_address
        uint xmin
    }
    order_items {
        uuid id PK
        uuid store_id FK
        uuid order_id FK
        uuid product_id FK
        uuid variant_id FK
        text product_name_snapshot
        text variant_label_snapshot
        text sku_snapshot
        bigint unit_price_piasters
        int quantity "CHECK > 0"
        bigint line_total_piasters
    }
    payment_attempts {
        uuid id PK "sent as Paymob special_reference"
        uuid store_id FK
        uuid order_id FK
        text provider "Paymob|Fake"
        text status "Pending|Succeeded|Failed"
        bigint amount_piasters
        text currency "EGP"
        text external_intention_id
        text external_transaction_id
        text checkout_url
        timestamptz created_at
    }
    payment_callbacks {
        uuid id PK
        uuid store_id FK
        uuid payment_attempt_id FK
        text provider
        text external_transaction_id
        bool is_pending
        bool is_success
        text dedup_key "UK(provider, external_transaction_id, is_pending, is_success) claimed ONLY after valid signature"
        text payload_sha256
        bool hmac_valid
        bool processed
        jsonb raw_payload
        timestamptz received_at
    }
    shipments {
        uuid id PK
        uuid store_id FK
        uuid order_id FK_UK "at most 1 shipment per order"
        text carrier "Mock Shipping"
        text tracking_number UK "MSH-yyyyMMdd-####"
        text status "Created|PickedUp|InTransit|OutForDelivery|Delivered"
        timestamptz eta_from
        timestamptz eta_to
        uint xmin
    }
    shipment_events {
        uuid id PK
        uuid store_id FK
        uuid shipment_id FK
        text status
        text title_ar
        text description_ar
        timestamptz occurred_at
    }
    store_wallets {
        uuid store_id PK_FK
        bigint balance_piasters
        uint xmin "concurrency token + row lock for sequential balance_after"
    }
    wallet_entries {
        uuid id PK
        uuid store_id FK
        uuid order_id FK "UK(order_id, entry_type) where order_id is not null"
        text entry_type "SeedCredit|OrderCommission"
        bigint amount_piasters "signed: +credit / -debit"
        bigint balance_after_piasters
        text description_ar
        timestamptz created_at
    }
    store_payment_settings {
        uuid id PK
        uuid store_id FK_UK
        bool paymob_card_enabled
        text public_key
        text secret_key_encrypted
        text hmac_secret_encrypted
        text card_integration_id
        bool use_fake_gateway "Dev only"
    }
    idempotency_records {
        uuid id PK
        uuid store_id FK
        text key "UK(store_id, scope, key)"
        text scope "Checkout|PaymentAttempt"
        text request_hash
        int status_code
        jsonb response_body
        timestamptz expires_at
    }
```

**Additional unique constraints & concurrency rules:**
- `orders.primary_payment_attempt_id` records the single primary payment that confirmed the order, while `payment_attempts` has **no** hard unique index on `(order_id) WHERE status = 'Succeeded'` — so a genuine late/double verified payment never crashes the callback; instead, the verified attempt is always recorded and `orders.needs_refund = true` is set and surfaced on the dashboard.
- Unique index on `shipments (order_id)` → enforces at most one shipment per order.
- Partial unique index on `wallet_entries (order_id, entry_type) WHERE order_id IS NOT NULL` → enforces 1% commission recorded at most once per order; per-store row lock (`SELECT ... FOR UPDATE` on `store_wallets`) ensures concurrent orders compute strictly sequential `balance_after_piasters`.
- Unique index on `payment_callbacks (provider, external_transaction_id, is_pending, is_success)` → claimed **only after** cryptographic signature verification succeeds, so a forged callback never blocks a real one and a `pending` callback never blocks the final `success`/`failed` callback.

---

## 3. State Machines (Domain-Enforced)

```mermaid
stateDiagram-v2
    state "OrderStatus" as OS {
        [*] --> PendingPayment
        PendingPayment --> Confirmed : PaymentSucceeded
        PendingPayment --> Cancelled : ReservationExpired
        Confirmed --> Processing : MerchantStartsPacking / ShipmentCreated
        Processing --> Shipped : ShipmentPickedUp / InTransit
        Shipped --> Completed : ShipmentDelivered (auto)
    }

    state "PaymentStatus" as PS {
        [*] --> Pending
        Pending --> Paid : VerifiedCallback / Inquiry
        Pending --> Failed : FailedCallback
        Failed --> Pending : RetryPaymentAttempt
    }

    state "ShipmentStatus" as SS {
        [*] --> Created
        Created --> PickedUp
        PickedUp --> InTransit
        InTransit --> OutForDelivery
        OutForDelivery --> Delivered
    }
```

Rules enforced inside domain aggregate methods:
- Invalid or out-of-order transitions return a domain `Error` (`Result.Failure`), never silently mutate.
- `PaymentStatus.Paid` is terminal in Cycle 1 — a late `Failed` callback never downgrades a `Paid` order.
- `ShipmentStatus.Delivered` raises `ShipmentStatusChanged(Delivered)` which automatically transitions `OrderStatus` → `Completed`.

---

## 4. API Contract (Minimal APIs, RFC 9457 `ProblemDetails`)

### 4.1 Auth & Identity (`/api/auth/*`, Cookie Auth + Antiforgery CSRF)
- `POST /api/auth/register` — create merchant, send 6-digit OTP via SMTP (Mailpit in Dev).
- `POST /api/auth/verify-email` — verify 6-digit code, sign in merchant cookie.
- `POST /api/auth/resend-code` — rate-limited resend of 6-digit code.
- `POST /api/auth/login` — email + password login (rate-limited).
- `POST /api/auth/logout` — sign out.
- `GET /api/auth/me` — returns authenticated merchant + their store summary (never takes store from URL).
- `GET /api/auth/csrf` — issues antiforgery token for SPA mutations.

### 4.2 Merchant Dashboard (`/api/merchant/*`, Authenticated, Scoped by Authenticated Merchant's `StoreId`)
- `GET /api/merchant/store` / `PUT /api/merchant/store` — store setup (name, slug, contact, flat shipping fee, policies, logo/cover).
- `GET /api/merchant/store/check-slug?slug=...` — validates Latin slug, reserved words, uniqueness.
- `GET /api/merchant/products` / `POST /api/merchant/products` — list & create product with variants.
- `GET /api/merchant/products/{productId}` / `PUT /api/merchant/products/{productId}` / `DELETE /api/merchant/products/{productId}` — view, update, soft-delete product & variants.
- `POST /api/merchant/uploads/images` — validated image upload (MIME, magic bytes, size limit, safe filename).
- `GET /api/merchant/payments/settings` / `PUT /api/merchant/payments/settings` — returns masked indicator (`hasSecretKey`, `hasHmacSecret`, read-only `webhookUrl`); writes encrypted secrets at rest.
- `POST /api/merchant/payments/test-connection` — tests Paymob Intention/Auth credentials (or Fake gateway in Dev).
- `GET /api/merchant/dashboard` — KPI totals (paid sales, completed orders, total commission, wallet balance) + recent orders.
- `GET /api/merchant/orders` / `GET /api/merchant/orders/{orderId}` — list & detail with full audit timeline, payment info, stock delta, shipment events.
- `POST /api/merchant/orders/{orderId}/prepare` — merchant marks `Confirmed` → `Processing`.
- `GET /api/merchant/wallet` — balance, total commissions, commission rate (1%), paginated ledger entries.

### 4.3 Public Storefront (`/api/storefront/{slug}/*`, Server resolves `slug` → `StoreId`, 404 on unknown)
- `GET /api/storefront/{slug}` — cached store settings + published products (`HybridCache` + Redis, tagged by `store:{storeId}`).
- `GET /api/storefront/{slug}/products/{productSlug}` — cached product detail + variants (note: live stock checked authoritatively at checkout, never trusted from cache).
- `POST /api/storefront/{slug}/checkout` — requires `Idempotency-Key` header; rate-limited; accepts `{ items: [{ variantId, quantity }], customer, shippingAddress }`; computes all prices server-side; atomically reserves stock with 15-min expiry; creates `PendingPayment` order; returns `{ orderId, orderNumber, totalPiasters }`.
- `POST /api/storefront/{slug}/orders/{orderId}/pay` — requires `Idempotency-Key`; creates `PaymentAttempt`; calls `IPaymentGateway` (Paymob Intention API or Dev `FakePaymentGateway`); returns `{ paymentAttemptId, checkoutUrl, mode }`.
- `GET /api/storefront/{slug}/orders/{orderId}/status` — returns current payment/order/shipment status + signed expiring tracking token once paid (used by `Payment` page polling & SignalR join).
- `POST /api/storefront/{slug}/track/lookup` — rate-limited; requires `{ code, phone }` (order number or tracking number + customer phone); returns `{ trackingToken, orderNumber, trackingNumber }`.
- `GET /api/storefront/{slug}/track/{trackingToken}` — verifies signed token + store scope; returns shipment status, 5-step progress, reverse-chronological `ShipmentEvents`, order items summary, carrier details (no PII leak).

### 4.4 Webhooks & Dev-Only Endpoints
- `POST /api/webhooks/{provider}` (`paymob`, and `fake` in Development) — rate-limited; verifies provider HMAC-SHA512 signature (constant-time) **first**; rejects invalid signatures before claiming any dedup key; validates `amount_cents`, `currency == "EGP"`, `integration_id`, `merchant_order_id` (= `PaymentAttempt.Id`), `success`, `pending`; claims deduplication key `(provider, external_transaction_id, is_pending, is_success)` only after signature verification; routes through Wolverine Inbox/Outbox. Handles late/double verified payments cleanly (re-reserves stock if cancelled and stock available; otherwise records payment and sets `needs_refund = true`).
- `POST /api/dev/fake-payment/complete` *(Development only — not mapped outside Dev)* — triggers `FakePaymentGateway` to construct and send an **HMAC-SHA512 signed server callback** into the exact same callback verification, deduplication, inbox, and outbox pipeline (`succeed`, `fail`, `pending`, `out_of_stock`).
- `GET /api/dev/shipping/shipments`, `POST /api/dev/shipping/{shipmentId}/advance`, `POST /api/dev/shipping/{shipmentId}/reset` *(Development only — not mapped outside Dev; **requires authenticated merchant** and strictly scopes to that merchant's `StoreId`)* — drives `Shipping.dc.html` simulator one step at a time.

### 4.5 SignalR Hubs
- `/hubs/merchant` (Authenticated) — auto-joins group `store:{storeId}` from authenticated claim; pushes `OrderPlaced`, `PaymentStatusChanged`, `ShipmentStatusChanged`.
- `/hubs/tracking` (Anonymous with signed expiring `trackingToken` query/header) — validates token signature, expiry, and `orderId`; joins `order:{orderId}`; pushes `PaymentStatusChanged`, `ShipmentStatusChanged`.
- Clients treat SignalR messages as invalidation signals and refetch via TanStack Query (and refetch on reconnect).

---

## 5. Wolverine 7 Message Flow (Outbox + Inbox + Background Jobs)

Wolverine 7 EF Core integration uses `AddDbContextWithWolverineIntegration<StorologyDbContext>()` with `opts.UseEntityFrameworkCoreTransactions()` and `IUnitOfWork` owning the single commit per command so domain state and outgoing outbox envelopes commit atomically in one transaction (verified via rollback & crash-recovery integration tests).

```mermaid
sequenceDiagram
    participant C as Customer
    participant API as Checkout/Webhook API
    participant DB as PostgreSQL (Entities + Wolverine Outbox/Inbox)
    participant W as Wolverine Local Durable Queue
    participant HUB as SignalR Hub + HybridCache

    C->>API: POST /checkout (Idempotency-Key)
    API->>DB: Tx: Reserve stock + Create Order (PendingPayment) + Outbox(OrderPlaced)
    W->>HUB: Push OrderPlaced to store:{storeId}

    API->>DB: Signed Callback (Verify HMAC FIRST -> amount/currency -> claim dedup key (provider, txnId, isPending, isSuccess))
    API->>DB: Tx: Record PaymentCallback + Mark Attempt Succeeded + Outbox(PaymentSucceeded)

    W->>DB: Inbox(PaymentSucceeded): Commit StockReservation (or re-reserve if Cancelled, else needs_refund) + Order -> Confirmed + Outbox(OrderConfirmed)
    W->>HUB: Push PaymentStatusChanged + Invalidate catalog cache

    W->>DB: Inbox(OrderConfirmed): Create Mock Shipment (MSH-yyyyMMdd-####, Created) + Lock store_wallets & Record 1% WalletEntry + Outbox(ShipmentStatusChanged)
    Note over W,DB: Order stays Confirmed until merchant clicks Prepare (Processing) or Shipment is PickedUp
    W->>HUB: Push ShipmentStatusChanged to store:{storeId} & order:{orderId}

    Note over W,DB: Simulator (authenticated merchant, store-scoped) advances PickedUp -> InTransit -> OutForDelivery -> Delivered
    W->>DB: Inbox(ShipmentStatusChanged: PickedUp): Order -> Processing -> Shipped
    W->>DB: Inbox(ShipmentStatusChanged: Delivered): Order -> Completed
    W->>HUB: Push ShipmentStatusChanged (Dashboard & Tracking refetch live)
```

**Background scheduled jobs (Wolverine / `BackgroundService`):**
1. **Reservation Expiry Sweeper** (every 60s): releases expired `Active` `StockReservation` rows and cancels unpaid `PendingPayment` orders.
2. **Paymob Transaction Inquiry Reconciler** (every 2m): queries Paymob Transaction Inquiry API for `Pending` `PaymentAttempt`s older than 2 minutes in case a webhook was missed.

---

## 6. Execution Plan & Time Boxes

| Hours | Block | Key Deliverables & Verification Gate |
|---|---|---|
| **0–1** | **Phase 0 & Phase 1 (Done)** | `00-AUDIT-REPORT.md`, `00-AUDIT-REPORT.ar.md`, `01-PLAN.md`, `DECISIONS.md`, `ROADMAP.md`, `PROGRESS.md`. Approved with Paymob moved to final block. |
| **1–3** | **Block 1: Foundation, Domain, DB, Auth** | Git init, `.NET 11` solution, `Directory.Packages.props`, Docker Compose (`postgres`, `redis`, `mailpit`), Domain entities + state machines (including late/double payment `needs_refund` & D-06), EF Core schema + migrations, Identity + 6-digit OTP email verification (with max attempt limit + resend rate limit), `Storology.Domain.Tests` + `Storology.Architecture.Tests` green. |
| **3–5** | **Block 2: Merchant Setup, Catalog, Uploads, Payments Settings** | Commands/Queries + `HybridCache` (Redis), Store setup + slug rules, Products + variants + image upload, encrypted payment settings, pnpm workspace (`@storology/ui` tokens & components, `@storology/api-client`, `dashboard` SPA screens: `Login`, `StoreSetup`, `Products`, `ProductEdit`, `Payments`). |
| **5–7** | **Block 3: Storefront, Cart, Checkout, Stock Reservation** | Astro SSR `storefront` (`/`, `/s/{slug}`, `/s/{slug}/products/{productSlug}`, `/s/{slug}/cart`, `/s/{slug}/checkout`, `/s/{slug}/payment`, `/s/{slug}/track`) + mobile responsive layouts; atomic `StockReservation`, `Idempotency-Key`, concurrent oversell & double-click integration tests. |
| **7–9** | **Block 4: FakePaymentGateway (Signed Callback Pipeline), Reconciliation, Outbox/Inbox** | `IPaymentGateway` + `FakePaymentGateway` sending HMAC-SHA512 signed server callbacks through the full verification/dedup/inbox/outbox pipeline; payment retry after failure; reconciliation job; integration tests for forged HMAC (must not block real), pending-then-final dedup, 5× duplicate callback, late/double payment (`needs_refund`), rollback/crash delivery. |
| **9–10** | **Block 5: Mock Shipping, Simulator, Tracking, Dashboard, Wallet, SignalR** | `IShippingProvider` mock (`MSH-yyyyMMdd-####`), authenticated store-scoped Dev simulator (`Shipping`), phone-verified tracking (`Track`, `Tracking`), `Dashboard` (including `needs_refund` banner), `Order`, `Wallet` (1% commission with per-store lock + concurrency test), SignalR live updates, 2 isolated demo stores (`/s/bayt-elqotn`, `/s/demo-store`). |
| **10–11** | **Block 6: E2E, Mobile/RTL Polish (Fake Gateway Gate)** | Playwright full-cycle E2E test (desktop + `390×844` mobile) passing with `FakePaymentGateway`. Report payment as "tested with fake gateway only" and cycle not yet complete until Block 7 passes. |
| **11–12** | **Block 7 (Final): Real Paymob Test Mode Adapter & Live Demo** | Add `PaymobPaymentGateway` (Intention API, Unified Checkout, HMAC-SHA512, Transaction Inquiry) behind `IPaymentGateway` with **zero changes to Domain or Application**. Capture real Paymob Test Mode callback, run manual demo (`docs/DEMO.md`), finalize `README.md` & `docs/02-DELIVERY-REPORT.ar.md`. |

---

## 7. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| **.NET 11 + Wolverine 7 / EF Core / Npgsql package version alignment** | Verify exact NuGet package versions on `dotnet restore` at the start of Block 1; pin all versions in `Directory.Packages.props`; check licenses (MIT/Apache-2.0). If any package lacks a `net11.0` target, report immediately and propose a verified compatible version. |
| **Paymob Test Mode credentials & local HTTPS tunnel** | Support real Paymob Test Mode via env/encrypted per-store settings + document local tunnel setup (Cloudflare Tunnel / ngrok) in `docs/DEMO.md`. Include Dev-only `FakePaymentGateway` running through the exact same callback verification and outbox/inbox pipeline for automated tests and offline demos. |
| **Wolverine 7 Weasel vs. EF Core Migrations collision** | Keep Wolverine's internal tables in a dedicated PostgreSQL schema (`wolverine`) managed by Wolverine/Weasel, cleanly separated from EF Core's `public` schema migrations. |
| **Concurrent last-unit checkout race** | Enforce conditional SQL update (`UPDATE product_variants SET stock_reserved = stock_reserved + @qty WHERE id = @id AND (stock_on_hand - stock_reserved) >= @qty`) plus PostgreSQL `xmin` concurrency token, proven by a parallel-checkout integration test. |
| **Multi-tenant leakage across `/s/{slug}` stores** | Every table has `store_id`; every storefront query filters by server-resolved `StoreId`; every merchant query filters by authenticated claim `StoreId`; cart `localStorage` keys and `HybridCache` keys are namespaced by `StoreId`; proven by cross-tenant integration tests. |
