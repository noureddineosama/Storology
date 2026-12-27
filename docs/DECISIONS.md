# Storology — Architecture & Scope Decisions Log (`DECISIONS.md`)

Every conflict between `reference/design`, `reference/vibe`, `reference/Storology Business Plan.pdf`, and the master build prompt is recorded here along with the authoritative decision.

---

## D-01: Clean Isolated `.NET 11 + React + Astro` Build vs. Porting `reference/vibe`
- **Conflict:** `reference/vibe` is a Next.js 15 / Supabase / TypeScript monorepo with 192 migrations and 867+ routes, while the target stack is `.NET 11 + React + Astro` for the First Business Cycle.
- **Decision:** Build a clean, isolated solution in `backend/` and `frontend/` for Cycle 1 only. Leave `reference/` untouched. Port only validated domain concepts (minor-unit money, server-side price recalculation, separate state machines, webhook deduplication, rate limiting).

## D-02: Out-of-Scope Controls Shown in Design Screens
- **Conflict:**
  - `Payments.dc.html` shows toggles for **Paymob Mobile Wallet** and **COD** (`الدفع عند الاستلام`).
  - `Checkout.dc.html` shows a **coupon code input** (`كود الخصم`) and discount line.
  - `Wallet.dc.html` shows a **wallet top-up form** (`شحن الرصيد`).
  - Prompt Section 5 explicitly marks COD, mobile wallets, coupons, and wallet top-up as **Out of Scope**.
- **Decision:** Exclude COD, mobile wallets, coupons, and wallet top-up from active functionality and API endpoints. In the UI, omit coupon inputs and top-up forms (or show a clear read-only "قريبًا — خارج نطاق الدورة الأولى" badge where helpful for visual parity on `Payments`), ensuring zero fake/stubbed actions exist.

## D-03: Multi-Tenant Storefront URL Format (`/s/{slug}`)
- **Conflict:** `StoreSetup.dc.html` previews the store URL as `storology / bayt-elqotn`, whereas Prompt Section 5 mandates path-based routes `/s/{slug}`, `/s/{slug}/products/{productSlug}`, `/s/{slug}/cart`, `/s/{slug}/checkout`, `/s/{slug}/payment`, `/s/{slug}/track`.
- **Decision:** Use `/s/{slug}` everywhere (storefront routes, `StoreSetup` live preview, Paymob redirect URLs, tracking links). Reserve system slugs (`api`, `admin`, `dashboard`, `login`, `signup`, `s`, `hubs`, `health`, `track`, `dev`, `static`, `assets`).

## D-04: Product Variants Modeling vs. Flat Form in Design
- **Conflict:** `Products.dc.html` displays flat product fields (single price/stock/SKU) alongside size/color checkboxes, and `ProductEdit.dc.html` omits variants/images/publish flag. Prompt Section 8 requires `ProductVariant` entities and variant-level stock reservation at checkout.
- **Decision:** Every `Product` owns one or more `ProductVariant` rows (if a merchant adds no options, a default variant is created automatically; if size/color options are selected, variants are managed per option combination with SKU, price, and stock). Both `Products` and `ProductEdit` allow editing variants, images, and the publish flag while preserving the clean RTL layout of the design.

## D-05: Commission Base (1% Including Shipping)
- **Conflict:** `Storology Business Plan.pdf` states "1% of every order value" without specifying whether shipping is included; `Payments.dc.html`, `Dashboard.dc.html`, and `Wallet.dc.html` explicitly show `1% × 760 EGP (700 items + 60 shipping) = 7.60 EGP`, and Prompt Section 8 Rule 7 confirms "1% of the order total (including shipping, as in the design)".
- **Decision:** Calculate commission as `Math.Round(order.TotalPiasters * 0.01m, MidpointRounding.AwayFromZero)` (1% of order total including shipping), recorded once per confirmed order in `wallet_entries` (`UK(order_id, entry_type)`). Seed each demo merchant wallet with `+100.00 EGP` (`10,000` piasters).

## D-06: Order, Payment, and Shipment State Machine Alignment
- **Conflict:** `Order.dc.html` displays `قيد التجهيز` (`Processing`) immediately after payment, and `Dashboard.dc.html` timeline omits `PickedUp` and `InTransit`. Prompt Section 8 defines three strict state machines:
  - `OrderStatus`: `PendingPayment → Confirmed → Processing → Shipped → Completed` (or `PendingPayment → Cancelled`)
  - `PaymentStatus`: `Pending → Paid` or `Pending → Failed → Pending`
  - `ShipmentStatus`: `Created → PickedUp → InTransit → OutForDelivery → Delivered`
- **Decision:** Enforce all three state machines strictly in `Storology.Domain`. When `PaymentSucceeded` is handled: `Order` transitions `PendingPayment → Confirmed`; `OrderConfirmed` creates the mock `Shipment` (`Created`) and records the 1% commission. Merchant can click "تجهيز الطلب" (`Confirmed → Processing`) or advancing the shipment to `PickedUp`/`InTransit` advances `Order` through `Processing → Shipped`, and `Delivered` automatically transitions `Order → Completed`. Log all 5 `ShipmentEvent` steps in every timeline.

## D-07: Paymob Credentials Security
- **Conflict:** `Payments.dc.html` renders `Secret Key` and `HMAC Secret` as text inputs prefilled with `[محفوظ في السيرفر]` and an editable `Webhook URL`. Prompt Section 9 forbids returning secrets to the browser.
- **Decision:** Encrypt `SecretKey` and `HmacSecret` at rest using ASP.NET Core Data Protection. API responses return only boolean flags (`hasSecretKey`, `hasHmacSecret`) and a read-only copyable `webhookUrl`. Updating settings leaves existing encrypted secrets intact if the password inputs are submitted blank.

## D-08: Dev-Only Shipping Simulator & Fake Payment Gateway First
- **Conflict:** `Shipping.dc.html` appears in the merchant sidebar and `Payment.dc.html` includes simulation buttons. Prompt Sections 9 & 10 require that simulator endpoints and `FakePaymentGateway` exist **only in Development**, and approved review moved real Paymob integration to the final block (Block 7) without reducing scope.
- **Decision:** Gate `/api/dev/shipping/*` and `/api/dev/fake-payment/*` strictly behind `app.Environment.IsDevelopment()`. `/api/dev/shipping/*` requires an **authenticated merchant** and strictly scopes to that merchant's `StoreId`. `FakePaymentGateway` sends a real HMAC-SHA512 signed server callback through the exact same verification, deduplication, inbox, and outbox pipeline that real Paymob will use in Block 7 (without modifying Domain or Application). Until real Paymob Test Mode succeeds in Block 7, payment is reported as "tested with fake gateway only" and the cycle as not complete.

## D-09: Wolverine 7 Schema Isolation vs. EF Core Migrations
- **Conflict:** Wolverine 7 uses Weasel to manage durable envelope tables (`wolverine_incoming_envelopes`, `wolverine_outgoing_envelopes`, etc.), which can collide with EF Core migrations if placed in the same schema.
- **Decision:** Place all Wolverine/Weasel durable messaging tables in a dedicated PostgreSQL schema `wolverine`, while EF Core owns the `public` schema migrations. Integrate `IUnitOfWork` with `AddDbContextWithWolverineIntegration<StorologyDbContext>()` so business rows and outbox envelopes commit in one atomic PostgreSQL transaction.

## D-10: Auth Entry, Email OTP Attempt Limits & Tracking Security
- **Conflict:** `Main.dc.html` links `ابدأ متجرك` directly to `StoreSetup.dc.html`, and `Login.dc.html` lacks a "Resend OTP" button and brute-force attempt limit.
- **Decision:** Route unauthenticated users from `ابدأ متجرك` to `Login` (signup mode) with 6-digit email OTP verification (max **5 failed attempts** per code before invalidation + rate-limited "إعادة إرسال الكود"). Public tracking (`/s/{slug}/track`) requires both order/tracking number **and** customer phone number, issuing a signed expiring tracking token for both API queries and the SignalR tracking hub.

## D-11: Callback Deduplication Order & Late/Double Payment Handling
- **Decision:**
  1. **Signature before deduplication:** Verify the callback HMAC-SHA512 signature **before** claiming any deduplication key, so a forged callback can never poison/block a legitimate callback.
  2. **State-aware deduplication key:** Use `(provider, external_transaction_id, is_pending, is_success)` so a `pending` callback never blocks the subsequent final (`success` or `failed`) callback for the same transaction.
  3. **Late and double verified payments:** Never crash a verified callback with a unique-index violation on `payment_attempts`. Always record the verified payment:
     - *Success after `OrderStatus.Cancelled`:* attempt atomic stock re-reservation; if stock is available, reactivate to `Confirmed` and commit stock; if unavailable, keep payment recorded and set `order.NeedsRefund = true` (surfaced on merchant dashboard).
     - *Success for a `PaymentAttempt` already marked `Failed`:* update/record the verified payment; if the order is unpaid, process normally (re-reserving stock if needed, else `NeedsRefund = true`); if already `Paid`, set `NeedsRefund = true`.
     - *Second verified success on an already `Paid` order:* record the verified payment attempt and set `order.NeedsRefund = true` without triggering duplicate shipment/commission side effects.

## D-12: Wallet Concurrency Serialization
- **Decision:** Maintain a `store_wallets` row per store (`store_id PK`, `balance_piasters`, `xmin`) alongside append-only `wallet_entries`. Any commission debit acquires a row-level lock (`SELECT ... FOR UPDATE`) on `store_wallets` inside the database transaction before computing `balance_after_piasters` and inserting `wallet_entries`, guaranteeing strictly sequential balances under simultaneous orders.

## D-13: Thin ASP.NET Core Controllers Instead of Minimal API Endpoints
- **Decision:** Per user direction during Block 1, expose all HTTP routes via thin ASP.NET Core `[ApiController]` controllers (`Storology.Api/Controllers/`) rather than Minimal API endpoint lambdas. Each controller action sends a single Wolverine command or query and maps `Result` / `Result<T>` to RFC 9457 `ProblemDetails` via `ApiControllerBase`. Dev-only controllers are removed from routing outside Development via `DevelopmentOnlyControllerConvention`.

## D-14: Application Layer Structure (`Behaviors/`, `Common/`, `Features/<Name>/Dtos/`)
- **Decision:** Per user's preferred Application layout, `Storology.Application` is structured into `Behaviors/` (`AuthorizationBehavior`, `CachingBehavior`, `IdempotencyBehavior`, `LoggingBehavior`, `PerformanceBehavior`, `TransactionBehavior`, `ValidationBehavior`), `Common/` (`Constants`, `Diagnostics`, `Errors`, `Exceptions`, `Helpers`, `Interfaces`, `Models`, `Results`, `Rules`, `Validators`), and `Features/<Name>/{Commands,Queries,Events,Dtos}`, while preserving strict Clean Architecture boundaries (zero EF Core, ASP.NET, or Wolverine dependencies in `Storology.Application`).

## D-15: Compile-Time Automapping with Riok.Mapperly (Apache-2.0) Instead of Commercial AutoMapper 15+
- **Conflict:** User requested automapping; AutoMapper v15+ (16.x/17.x) switched from MIT to a commercial paid license, while Section 6 requires verifying every package's license.
- **Decision:** Use **Riok.Mapperly 4.3.1** (Apache-2.0, 100% open-source, compile-time source-generated mapping with zero runtime reflection overhead) in `Storology.Application/Common/Mappings/StorologyMapper.cs`.

## D-16: Strict 4-Layer Backend Architecture (Eliminated Separate `Storology.Common` Project)
- **Decision:** Per user direction, split `Storology.Common` into the 4 core layers (`Domain`, `Application`, `Infrastructure`, `Api`): `Result`/`Error` live in `Storology.Domain/Common/`, `IClock` lives in `Storology.Application/Common/Interfaces/`, and `PagedResult` lives in `Storology.Application/Common/Models/`. `Storology.Domain` now has zero project dependencies.
