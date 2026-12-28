# Storology — Cycle 1 Technical Architecture, Engineering Decisions & Complete Implementation Report

> **Implementation Status Declaration (Cycle 1 — Completed & Live in Production):**
> **Every single system, feature, architectural layer, security control, storefront theme, payment workflow, test suite, CI/CD pipeline, and cloud service documented in this file has already been fully implemented, tested, verified, and deployed live as part of Cycle 1 (the First Delivery Cycle) of the Storology demo platform.**
>
> This document is **not** a proposal, concept pitch, or future roadmap. It is an exact technical record of genuine, substantial engineering work executed end-to-end and verifiable right now via:
> - **Live Customer Storefront & Landing Page (Vercel · Astro 5 SSR):** https://storology-storefront.vercel.app
> - **Live Merchant & Admin Dashboard (Vercel · React 19 SPA):** https://storology-dashboard.vercel.app/login
> - **Live Backend API (Railway · `.NET 11` + PostgreSQL + Redis + `/data` Volume):** https://storology-api-production.up.railway.app/health
> - **Source Repository & Green GitHub Actions CI/CD:** https://github.com/noureddineosama/Storology
> - **Live-Verified Postman E2E Collection (`98 / 98` requests, `183 / 183` assertions passing against production):** [`docs/Storology.postman_collection.json`](./Storology.postman_collection.json)

---

## 1. Executive Summary & Definition of Cycle 1

### 1.1 What Cycle 1 Entails
**Storology** is an Arabic-first (RTL), multi-tenant SaaS e-commerce platform engineered specifically for Egyptian and MENA merchants. In accordance with the **Cycle 1 directives** of the project's business plan, the objective of Cycle 1 was to build a **production-grade, end-to-end demonstrable platform ("Demo")** that proves the complete commercial, operational, financial, and technical viability of the business — without cutting architectural corners.

Cycle 1 covers the **entire commerce lifecycle from zero to settlement**:
1. **Merchant Acquisition & 5-Step Guided Onboarding:** Self-service merchant registration, server-issued 6-digit OTP verification (with on-screen demo verification banner for frictionless testing), and a 5-step guided wizard to select a business vertical, reserve a unique store slug, configure Egyptian governorate shipping, and launch immediately.
2. **Multi-Vertical Dynamic Storefronts (3 Distinct Themes):** Instant, SEO-friendly server-rendered customer storefronts at clean full-word URLs (`/store/<slug>`) with bespoke color palettes, hero layouts, trust strips, and product grid densities for **Fashion (`ملابس وأزياء`)**, **Pharmacy (`صيدلية`)**, and **Accessories (`إكسسوارات`)**.
3. **Catalog, Multi-Variant Inventory & Atomic Stock Reservations:** Full CRUD for products and SKU variants (size, color, weight, stock), studio image upload to persistent volume storage, cross-tenant isolation, and atomic stock reservation with TTL expiration to prevent overselling during checkout.
4. **Egyptian Payment Gateway Integration (Paymob Test-Mode Hardened) & Dev Simulator:** Production-ready integration with the **Paymob Egypt Intention API**, strictly hardened to **Test Mode Only** (`egy_pk_test_` / `egy_sk_test_`) for Cycle 1 demo safety, with encrypted credentials at rest, `+20` Egyptian phone normalization, 20-field HMAC-SHA512 webhook verification, and an optional Dev Fake Payment Gateway for instant zero-dependency demos.
5. **Real-Time Order Fulfillment, Shipping Lifecycle & Live Tracking:** SignalR WebSockets pushing live order alerts to merchants (`MerchantHub`) and real-time shipment timeline updates to shoppers (`TrackingHub`), paired with a public tracking lookup (`OrderNumber + Phone` or signed `TrackingToken`) and a step-by-step Dev Shipping Simulator.
6. **Automated 1% Commission Revenue Model (`StoreWallet`):** Every paid order automatically records a **1% platform commission** ledger entry in exact integer EGP piasters (`1 EGP = 100 piasters`), visible to both the merchant (`/wallet`) and the platform administrator (`/admin`).
7. **Simultaneous Multi-Merchant Per-Tab Isolation:** Encrypted per-tab `X-Storology-Tab-Token` authentication enabling multiple merchants and the platform admin to operate concurrently in separate tabs of the same browser without cookie clobbering.
8. **Unified Platform Admin Portal (`/admin`):** Single-role platform governance dashboard with live GMV, 1% commission analytics, category breakdown, paginated stores & platform-wide orders, Admin role promotion/revocation, and account blocking/unblocking with lockout enforcement.
9. **Automated QA, CI/CD & Live Cloud Deployment:** Zero-warning `.NET 11` build, 4 automated test projects, a 98-request / 183-assertion Postman E2E suite, GitHub Actions CI/CD, and live production deployment across **Railway** (Backend + PostgreSQL + Redis + Persistent Volume) and **Vercel** (Dashboard + Storefront).

### 1.2 Business Plan Requirements → Cycle 1 Implementation Traceability

| Business Plan Directive | Implemented Cycle 1 Component | Concrete Verification Proof |
| :--- | :--- | :--- |
| **Zero monthly fee, 1% commission per paid order** | `StoreWallet` + `WalletEntry` ledger auto-deducting `1%` on confirmed payments | `GET /api/merchant/wallet` & `GET /api/platform/overview` (`commissionRatePercent: 1.0`) |
| **Arabic-first Egyptian commerce UX (EGP, governorates, RTL)** | Full RTL UI with `Alexandria Variable` font, integer EGP piasters (`Money`), 27 Egyptian governorates, `+20` phone normalization | Live Dashboard & Storefront (`bayt-elqotn`, `alshifa-pharmacy`, `demo-store`) |
| **Support multiple retail verticals with distinct brand feel** | 5-Step Onboarding Wizard + `storeTheme.ts` / `storefront-theme.css` (Fashion Emerald, Pharmacy Sky-Blue, Accessories Champagne Gold) | 3 live themed storefronts on Vercel with distinct layouts & themed Cart/Checkout |
| **Prevent overselling & duplicate charges under concurrency** | `StockReservation` TTL + PostgreSQL `xmin` optimistic concurrency + `Idempotency-Key` (`IdempotencyRecord`) + DB check constraints | Postman Folder 08 (`Idempotent Replay` + `Stock Overflow Guard`) |
| **Local Egyptian card payments (Paymob) safe for demo** | `PaymobPaymentGateway` + `UpdatePaymentSettingsCommand` enforcing `egy_pk_test_`/`egy_sk_test_` (`400 paymob.test_mode_only`), Data Protection encryption, 20-field HMAC-SHA512 | `Storology.Application.Tests` (4/4 passing) + Postman Folders 06 & 09 |
| **Live order & shipment visibility for merchants & shoppers** | SignalR (`MerchantHub`, `TrackingHub`), `TrackingIsland`, `ShippingSimulatorPage`, signed `TrackingToken` | Postman Folders 10 & 11 (`Tracking Timeline` updates after shipment advance) |
| **Strict tenant isolation & clean professional URLs** | Full-word URLs (`/store/:slug`, `/merchant/:slug/*`, `/admin`), `StoreId`-scoped queries, `X-Storology-Tab-Token` per-tab isolation | Postman Folders 03 & 05 (3 concurrent tabs + cross-tenant `404` guard) |
| **Centralized platform oversight & abuse prevention** | Unified `Admin` role (`/admin`), GMV/commission KPIs, role governance, User Block/Unblock with Identity lockout + self-protection guards | Postman Folder 12 (Block → `401` login rejected → Unblock → `200` restored) |
| **Mobile-ready & cloud-deployable demo** | Full mobile/tablet/desktop responsive CSS across all pages, Railway Docker + Postgres + Redis + Volume, Vercel SSR + SPA, GitHub Actions CI/CD | All 6 live production endpoints return `HTTP 200`; CI & CD green on `main` |

---

## 2. System Architecture Overview

```mermaid
flowchart TB
    subgraph Client["Presentation Layer (pnpm Monorepo · TypeScript 5.8 · Deployed on Vercel)"]
        SF["Customer Storefront & Landing<br/>Astro 5.7 SSR + React 19 Islands<br/>https://storology-storefront.vercel.app"]
        DB["Merchant & Platform Admin SPA<br/>React 19 + Vite 6.3 + TanStack Query<br/>https://storology-dashboard.vercel.app"]
        PKG["Shared Workspace Packages<br/>@storology/ui · @storology/api-client · @storology/config"]
        SF --- PKG
        DB --- PKG
    end

    subgraph API["Backend API (.NET 11 Clean Architecture · Deployed on Railway)"]
        PIPE["HTTP Pipeline<br/>ForwardedHeaders · SecurityHeaders · StaticFiles (/uploads)<br/>CORS · Auth · TabSessionAuth · Authorization · RateLimiting"]
        ENDP["10 REST Controllers + 2 SignalR Hubs<br/>/hubs/merchant · /hubs/tracking · /health"]
        APP["Application Layer (CQRS Vertical Slices)<br/>WolverineFx 7.4 · FluentValidation 12.2 · Riok.Mapperly 4.3"]
        DOM["Domain Layer (Zero Dependencies)<br/>Aggregates · Value Objects · Result&lt;T&gt; · Domain Events"]
        PIPE --> ENDP --> APP --> DOM
    end

    subgraph Data["Data, Caching, Storage & External Services (Railway)"]
        PG[("PostgreSQL 17/18<br/>EF Core 11 · Npgsql · xmin Concurrency<br/>Wolverine Transactional Outbox")]
        REDIS[("Redis 7 + HybridCache 11.1<br/>L1 In-Memory + L2 Distributed Cache")]
        VOL[("Railway Persistent Volume (/data)<br/>/data/uploads · /data/dp-keys")]
        PAYMOB["Paymob Egypt Intention API<br/>Test-Mode Guard · 20-Field HMAC-SHA512<br/>+ Dev Fake Payment Gateway"]
        OBS["Serilog 11 · OpenTelemetry 1.22 · MailKit 5.2"]
    end

    SF -- "SSR + REST + SignalR" --> PIPE
    DB -- "REST + X-Storology-Tab-Token + SignalR" --> PIPE
    APP --> PG
    APP --> REDIS
    APP --> VOL
    APP --> PAYMOB
    API --> OBS
```

---

## 3. Technology Stack Comparison & Business Justification

Every technology choice in Storology was evaluated against **four core business criteria** for an Egyptian multi-tenant e-commerce SaaS:
1. **Financial & Concurrency Integrity** (zero rounding errors, zero overselling, zero lost webhooks).
2. **Storefront Conversion Speed & SEO** (fast first-byte load on Egyptian 4G mobile networks).
3. **Architectural Maintainability & Low Operational Overhead** (clean modular monolith that scales horizontally without premature microservice tax).
4. **Total Cost of Ownership (TCO)** for a startup/demo phase.

### 3.1 Backend Runtime & Framework: `.NET 11` (C# 15) + Clean Architecture

| Criteria | **`.NET 11` (Chosen)** | Node.js / NestJS | Laravel (PHP) | Spring Boot (Java) |
| :--- | :--- | :--- | :--- | :--- |
| **Raw Throughput & Memory** | Exceptional (Kestrel, AOT-ready, low GC overhead per container) | Moderate (single-threaded event loop; CPU-bound tasks block) | Lower per-worker throughput (PHP-FPM / Octane overhead) | High throughput, but 2–3× higher baseline RAM footprint on cloud containers |
| **Type Safety & Financial Modeling** | Compile-time strong typing, `readonly record struct` (`Money`), `TreatWarningsAsErrors=true` | Structural TypeScript erased at runtime | Weak/gradual typing at runtime | Strong typing, more boilerplate |
| **Built-in Enterprise Primitives** | Native ASP.NET Core Identity, Data Protection, Rate Limiting, SignalR, HybridCache, OpenAPI, Resilience | Requires assembling 6–10 third-party npm packages | Good ecosystem, but weaker real-time WebSocket & strict concurrency primitives | Strong, but heavier startup & configuration |
| **Why Optimal for Storology** | **Best performance-per-dollar on Railway containers**, first-class SignalR WebSockets, built-in Data Protection for Paymob secret encryption, and strict compile-time safety for financial & inventory invariants. | | | |

### 3.2 Messaging, CQRS & Reliability: `WolverineFx 7.4` (PostgreSQL Transactional Outbox)

| Criteria | **`WolverineFx 7.4` + Postgres Outbox (Chosen)** | MediatR + Raw EF Core | MassTransit + RabbitMQ / Kafka |
| :--- | :--- | :--- | :--- |
| **Transactional Outbox** | Built-in PostgreSQL outbox (`wolverine` schema) committed atomically with domain state | None out-of-the-box (risk of lost events/side-effects on crash) | Requires separate message broker infrastructure |
| **Concurrency Retries** | Native `OnException<DbUpdateConcurrencyException>().RetryTimes(5)` | Manual retry boilerplate | Broker-level retries only |
| **Operational Cost (Cycle 1)** | **$0 extra infra** (reuses PostgreSQL) | $0, but fragile | Extra paid broker container + ops overhead |
| **Why Optimal for Storology** | Gives **enterprise-grade guaranteed delivery** (order confirmation → wallet commission → SignalR notification → email) using only PostgreSQL, with a zero-friction upgrade path to external queues in Cycle 2. | | |

### 3.3 Database: `PostgreSQL` + `EF Core 11` (`Npgsql`)

| Criteria | **`PostgreSQL` (Chosen)** | MongoDB (NoSQL) | MySQL / MariaDB | SQL Server |
| :--- | :--- | :--- | :--- | :--- |
| **ACID & Financial Ledgers** | Full ACID, `CHECK` constraints, partial/composite unique indexes | Weak multi-document transactional ergonomics for ledgers | Good, weaker `CHECK`/JSON/concurrency features | Excellent, but costly licensing on Linux/cloud |
| **Optimistic Concurrency** | Built-in zero-column-overhead `xmin` system column (`IsRowVersion()`) | Manual version field | Manual version column | `rowversion` column |
| **Cloud Cost & Ecosystem** | Free/low-cost managed Postgres on Railway, Neon, Supabase; native Wolverine Outbox support | Higher memory footprint | No native `xmin` | High hosting cost |
| **Why Optimal for Storology** | E-commerce inventory, orders, and 1% commission ledgers are **fundamentally relational and transactional**. PostgreSQL enforces invariants (`StockReserved <= StockOnHand`, `PricePiasters > 0`) at the database engine level. | | | |

### 3.4 Caching Strategy: `Microsoft.Extensions.Caching.Hybrid` (L1 In-Memory + Redis 7 L2)

| Criteria | **`HybridCache` L1 + Redis 7 L2 (Chosen)** | Standalone Redis Only | No Caching |
| :--- | :--- | :--- | :--- |
| **Read Latency** | Sub-millisecond L1 hits + fast L2 shared cache across replicas | Network hop on every request | Full SQL query on every storefront visit |
| **Cache Stampede Protection** | Built-in request coalescing (`GetOrCreateAsync`) | Manual locking required | N/A (DB overload under traffic spikes) |
| **Graceful Fallback** | Automatically runs pure L1 if `ConnectionStrings__Redis` is omitted | Hard failure without Redis | N/A |
| **Why Optimal for Storology** | Public storefront catalogs are **99% read-heavy**. HybridCache + Redis eliminates repeated catalog queries while `HybridCatalogCacheInvalidator` immediately purges stale entries on merchant product/store edits. | | | |

### 3.5 Customer Storefront: `Astro 5.7 SSR` + `React 19 Islands`

| Criteria | **`Astro 5.7 SSR` + React Islands (Chosen)** | Next.js (App Router) | Pure React SPA (Vite) |
| :--- | :--- | :--- | :--- |
| **JavaScript Shipped to Shoppers** | **Minimal (Islands Architecture)** — static HTML for hero/cards/footer; JS only hydrated for Cart, Checkout, Payment, Tracking | Heavy full-page React hydration runtime | Full SPA bundle before first meaningful render |
| **SEO & Social Sharing (OG Tags)** | Native SSR HTML on every `/store/<slug>` and `/store/<slug>/products/<productSlug>` | Good SSR, higher bundle/complexity | Poor SEO without SSR |
| **Shared React Components** | Reuses `@storology/ui` and `@storology/api-client` directly with Dashboard | Reuses React, heavier framework lock-in | Reuses React, poor mobile LCP |
| **Why Optimal for Storology** | Shoppers arrive from Instagram/WhatsApp links on mobile networks. Astro SSR delivers **instant HTML + SEO** while hydrating only interactive islands (`CartIsland`, `CheckoutIsland`, `ProductPurchaseIsland`, `TrackingIsland`, `PublicProfileIsland`). | | | |

### 3.6 Merchant & Admin Dashboard: `React 19` + `Vite 6.3` + `TanStack Query`

| Criteria | **`React 19 + Vite 6.3` SPA (Chosen)** | Next.js | Blazor Server / WASM |
| :--- | :--- | :--- | :--- |
| **Interactivity & State** | Instant client-side navigation, optimistic cache invalidation (`TanStack Query`), smooth modal/tab transitions | Unnecessary SSR overhead for authenticated behind-login dashboards | Blazor Server has circuit memory/latency issues on unstable mobile networks; WASM has heavy initial download |
| **Hosting Cost** | **Free** static edge CDN on Vercel | Requires serverless compute | Requires persistent .NET server |
| **Why Optimal for Storology** | Authenticated dashboards don't need SEO; they need **snappy app-like responsiveness**, SignalR live cache invalidation, and zero server compute cost. | | | |

### 3.7 Validation & Mapping: `FluentValidation 12.2` + `Riok.Mapperly 4.3`

- **`FluentValidation`** integrates directly into the Wolverine pipeline (`opts.UseFluentValidation()`), automatically rejecting malformed commands with structured RFC 7807 `ProblemDetails` (`400 Bad Request`) before handlers execute.
- **`Riok.Mapperly`** generates mapping code **at compile time** (C# Source Generators) — zero runtime reflection overhead, zero silent runtime mapping bugs (unlike AutoMapper), and 100% compatible with AOT and `TreatWarningsAsErrors=true`.

### 3.8 Deployment & Hosting: `Railway` (Backend + DB + Redis + Volume) + `Vercel` (Frontends)

| Criteria | **`Railway + Vercel` (Chosen)** | Raw AWS (ECS + RDS + ElastiCache + CloudFront) | Heroku / Render |
| :--- | :--- | :--- | :--- |
| **Time to Production** | Minutes — Docker + managed Postgres + Redis + Volume + Edge CDN | Days/weeks of IAM, VPC, ALB, Terraform setup | Moderate; Render free tier sleeps on cold start |
| **WebSockets & HTTPS** | Native SignalR WebSockets + instant HTTPS domain (required by Paymob webhooks) | Requires ALB sticky sessions & ACM certs | Extra config |
| **Cost for Cycle 1 Demo** | **Free / ~$5/mo** total for full production demo | $60–$120+/mo minimum | $25–$50+/mo |
| **Why Optimal for Storology** | Delivers **real production HTTPS, private DB/Redis networking, persistent storage, and global frontend CDN** with zero DevOps bloat — and because the backend is containerized via `Dockerfile`, it remains 100% cloud-portable (AWS/Azure/GCP) for future scale. | | | |

---

## 4. Deep-Dive Rationale Behind Every Core Technical Decision

### 4.1 Exact Integer Financial Accounting (`Money` in Piasters)
- **Decision:** All prices, shipping fees, order totals, Paymob amounts, and 1% commission entries are stored and calculated as **64-bit signed integers (`long`) in EGP piasters** (`100 piasters = 1.00 EGP`), wrapped in the `Money` value object.
- **Rationale:** Floating-point (`double`/`float`) arithmetic introduces rounding drift (`0.1 + 0.2 !== 0.3`), and Paymob's Intention API itself expects `amount` in integer cents/piasters. Integer piasters guarantee 100% deterministic ledger reconciliation across Checkout → Paymob → Wallet → Admin GMV.

### 4.2 Railway `Result<T>` Pattern & RFC 7807 `ProblemDetails`
- **Decision:** Domain and application handlers never throw exceptions for expected business failures (e.g., `store.slug_taken`, `catalog.sku_exists`, `paymob.test_mode_only`, `tracking.invalid_token`). They return `Result<T>` with typed `Error` codes, mapped centrally by `ApiControllerBase.ToActionResult(...)` to standard RFC 7807 `ProblemDetails` (`400`, `401`, `403`, `404`, `409`).
- **Rationale:** Predictable error contracts for both frontend `ApiError` handling and Postman automated assertions, clean control flow, and zero exception-throwing performance penalty.

### 4.3 UUIDv7 Keys, `.ValueGeneratedNever()`, `xmin` Concurrency & DB Check Constraints
- **Decision:**
  - Entities generate time-ordered **UUIDv7** primary keys (`Guid.CreateVersion7()`) in the Domain layer, paired with `.ValueGeneratedNever()` in EF Core configurations (`CatalogConfigurations.cs`).
  - `Product` and `ProductVariant` use PostgreSQL's `xmin` system column (`IsRowVersion()`) for optimistic concurrency.
  - Database-level `CHECK` constraints enforce `"PricePiasters" > 0`, `"StockOnHand" >= 0 AND "StockReserved" >= 0 AND "StockReserved" <= "StockOnHand"`, and `"Quantity" > 0`.
- **Rationale:** UUIDv7 eliminates B-tree index fragmentation (unlike random UUIDv4) while allowing domain objects to know their IDs before DB persistence. `.ValueGeneratedNever()` ensures EF Core correctly tracks newly added variants on existing products as `EntityState.Added` (preventing `DbUpdateConcurrencyException` on `PUT /api/merchant/products/{id}`).

### 4.4 Idempotency Everywhere (Checkout, Payment Initiation & Webhook Inbox)
- **Decision:**
  - `POST /api/storefront/{slug}/checkout` and `POST /api/storefront/{slug}/orders/{orderId}/pay` require an `Idempotency-Key` header, persisted in `IdempotencyRecord`. Replaying the same key returns the exact original `orderId` without creating a duplicate order or double-reserving stock.
  - Incoming Paymob webhooks are stored in `PaymentCallback` (`PaymentCallbackInboxRepository`) for idempotent deduplication and complete raw auditability.
- **Rationale:** Mobile shoppers frequently tap "Confirm Order" twice on slow networks, and payment gateways retry webhooks. Idempotency guarantees zero duplicate orders and zero double-credited commissions.

### 4.5 Multi-Tenant Isolation & Per-Tab Multi-Merchant Session Isolation
- **Decision:**
  - Every tenant-owned table carries `StoreId`, and every merchant repository/query filters strictly by the authenticated merchant's resolved `StoreId` (cross-tenant access returns `404`).
  - Canonical full-word URLs (`/store/<slug>`, `/merchant/<slug>/dashboard`, `/admin`) with `301` redirects from legacy short paths (`/s/*`, `/m/*`).
  - On login, `IdentityAuthService` issues a **Data-Protected `X-Storology-Tab-Token`** header stored in browser `sessionStorage` (tab-scoped). `TabSessionAuthenticationMiddleware` validates it per request (and `?tab_token=` on SignalR), overriding the shared cookie.
- **Rationale:** Standard cookie auth breaks when two merchants (or a merchant and admin) open separate tabs in the same browser. Per-tab Data-Protected tokens provide **complete tab-level session isolation** while maintaining cookie compatibility and rejecting tampered tokens with `401`.

### 4.6 Paymob Egypt Intention API — Security & Test-Mode-Only Hardening
- **Decision:**
  - Both `UpdatePaymentSettingsCommand` and `PaymobPaymentGateway` strictly enforce Paymob test key prefixes (`egy_pk_test_` and `egy_sk_test_`), rejecting live keys with `400 paymob.test_mode_only`.
  - `SecretKey` and `HmacSecret` are encrypted at rest via ASP.NET Core Data Protection (`DataProtectionSecretProtector`) and **never** returned in plaintext (API exposes only `hasSecretKey` / `hasHmacSecret`).
  - Local Egyptian phones (`010...`, `011...`, `012...`, `015...`) are automatically normalized to `+201...`.
  - Incoming webhooks undergo **20-field lexicographical HMAC-SHA512** verification using constant-time `CryptographicOperations.FixedTimeEquals` (forged/missing signatures → `401`).
  - A `useFakeGateway` toggle is supported in Development/Demo mode for instant zero-network testing of `pending`, `succeed`, and `fail` outcomes.
- **Rationale:** Ensures Cycle 1 demos can test authentic Paymob Egypt flows safely without any risk of accidentally processing real live customer charges or leaking merchant credentials.

### 4.7 Persistent Storage & Data Protection Key Survival on Railway
- **Decision:**
  - When `STORAGE_PATH` (`/data` on Railway Volume) is configured:
    - ASP.NET Core Data Protection keys persist to `/data/dp-keys` (`PersistKeysToFileSystem`).
    - Uploaded images save to `/data/uploads/{storeId}` and are served via `UseStaticFiles("/uploads")`.
    - Bundled studio seed images (`uploads/seed/*.jpg`) are automatically copied into `/data/uploads/seed/` on startup if missing.
  - Upload validation enforces a `5 MB` cap, strict `Content-Type` allowlist (`image/jpeg`, `image/png`, `image/webp`), and **magic-byte signature inspection** (`0x89504E47`, `0xFFD8FF`, `RIFF....WEBP`) to block spoofed files.
- **Rationale:** Prevents ephemeral container redeploys from breaking encrypted Paymob secrets, invalidating active tab tokens, or wiping uploaded product/store cover images.

### 4.8 Multi-Vertical Storefront Theme Engine & UX Polish
- **Decision:** Three cohesive vertical themes in `storeTheme.ts` & `storefront-theme.css`:
  - **Fashion (`ملابس وأزياء`):** Emerald Green (`#0B6B4F`), split editorial hero, 4 trust cards, spacious catalog (`bayt-elqotn`).
  - **Pharmacy (`صيدلية`):** Clinical Sky-Blue (`#0369A1`), reversed clinical hero, 3-item trust bar, dense 4-column grid (`alshifa-pharmacy`).
  - **Accessories (`إكسسوارات`):** Warm Champagne Gold (`#8C5628`), centered boutique hero, luxury framed cards (`demo-store`).
- **Additional UX Decisions:**
  - Decoupled store hero cover (`store.coverUrl`) from product imagery with an empty-state uploader in Store Settings.
  - Custom Emerald `CustomSelect` in `@storology/ui` replacing all native OS `<select>` elements across Dashboard & Storefront (with `vite.resolve.dedupe: ['react', 'react-dom']` preventing dual-React hydration issues).
  - Compact ellipsis pagination, modal-first product/order workflows, mobile-safe responsive grids (`minmax(min(..., 100%), 1fr)`), active-session auto-redirect on `/login`, `PublicProfileIsland` on landing/storefronts, and an on-screen 6-digit server verification code banner with 1-click auto-fill for seamless demo sign-ups.

### 4.9 Unified Platform Admin Role
- **Decision:** Consolidated platform administration into a single **`Admin`** role (`admin@storology.test`) instead of splitting `Owner` vs. `Admin`.
- **Rationale:** Simplifies RBAC policies (`SecurityPolicies.RequireAdmin`), eliminates role confusion, and enforces safety guards preventing admins from demoting or blocking their own account (`400 Bad Request`).

---

## 5. Complete Project Structure & Architecture Layers

### 5.1 Repository Root Structure

```text
Storology/
├── .github/
│   └── workflows/
│       ├── ci.yml                         # .NET 11 build + xUnit v3 tests + Frontend builds + Docker check
│       └── cd.yml                         # Automated Vercel Dashboard & Storefront deployments from main
├── backend/                               # .NET 11 Clean Architecture Solution
│   ├── Storology.slnx
│   ├── Directory.Build.props              # net11.0, C# 15, Nullable, TreatWarningsAsErrors=true
│   ├── Directory.Packages.props           # Central Package Management (exact pinned versions)
│   ├── global.json                        # Microsoft.Testing.Platform runner
│   ├── .editorconfig                      # Strict analyzer & code-style rules
│   ├── Dockerfile                         # Multi-stage .NET 11 build + seed uploads + dynamic $PORT
│   ├── railway.json                       # Railway Dockerfile builder + /health check config
│   ├── src/
│   │   ├── Storology.Domain/              # Layer 1: Pure Domain (Zero external dependencies)
│   │   ├── Storology.Application/         # Layer 2: CQRS Vertical Slices, Validators, Mapperly, DTOs
│   │   ├── Storology.Infrastructure/      # Layer 3: EF Core 11, PostgreSQL, Redis, Paymob, Storage, Auth
│   │   └── Storology.Api/                 # Layer 4: 10 Controllers, SignalR Hubs, Middleware, Pipeline
│   └── tests/
│       ├── Storology.Domain.Tests/        # Domain invariant & value object unit tests (xUnit v3)
│       ├── Storology.Application.Tests/   # Paymob test-mode, phone normalization, handler tests
│       ├── Storology.Architecture.Tests/  # Automated Clean Architecture boundary tests (NetArchTest)
│       └── Storology.Integration.Tests/   # End-to-end API tests (Testcontainers Postgres + Redis)
├── frontend/                              # pnpm Workspace Monorepo (TypeScript 5.8)
│   ├── pnpm-workspace.yaml
│   ├── pnpm-lock.yaml
│   ├── apps/
│   │   ├── dashboard/                     # React 19 + Vite 6.3 Merchant & Admin SPA (+ vercel.json)
│   │   └── storefront/                    # Astro 5.7 SSR + React 19 Islands (+ @astrojs/vercel)
│   └── packages/
│       ├── ui/                            # Shared design tokens, CustomSelect, StatusBadge, utilities
│       ├── api-client/                    # Strongly-typed REST SDK (626+ lines of DTOs & ApiError)
│       └── config/                        # Shared TypeScript & tooling configs
└── docs/
    ├── CYCLE_1_TECHNICAL_ARCHITECTURE_AND_IMPLEMENTATION.md  # This document
    ├── DEPLOY_RAILWAY_VERCEL.md           # Step-by-step cloud deployment guide
    └── Storology.postman_collection.json  # 98-request / 183-assertion verified E2E Postman collection
```

### 5.2 Backend Clean Architecture Layer Breakdown

```text
backend/src/
├── Storology.Domain/                      # NO references to EF Core, ASP.NET, or Infrastructure
│   ├── Common/                            # AggregateRoot, Result<T>, Error, AppRoles
│   ├── ValueObjects/                      # Money (long piasters), StoreSlug
│   ├── Merchants/                         # Merchant aggregate
│   ├── Stores/                            # Store aggregate, StorePaymentSettings
│   ├── Catalog/                           # Product, ProductVariant, StockReservation, Enums
│   ├── Customers/                         # Customer entity
│   ├── Orders/                            # Order, OrderItem, OrderEnums, OrderEvents
│   ├── Payments/                          # PaymentAttempt, PaymentCallback, PaymentEnums, PaymentEvents
│   ├── Shipments/                         # Shipment, ShipmentEvent, ShipmentStatus, Events
│   ├── Wallets/                           # StoreWallet, WalletEntry, WalletEntryType (1% commission)
│   └── Idempotency/                       # IdempotencyRecord
│
├── Storology.Application/                 # References ONLY Storology.Domain
│   ├── Common/                            # Interfaces (Repositories, Gateways, Storage, Clock, UoW), Mappings (Mapperly), Models
│   └── Features/                          # CQRS Commands, Queries, Validators & DTOs per vertical slice
│       ├── Identity/                      # Register, VerifyEmail, ResendCode, Login, ChangePassword, GetCurrentMerchant
│       ├── Stores/                        # UpsertStore, GetMerchantStore, CheckStoreSlug
│       ├── Catalog/                       # CreateProduct, UpdateProduct, DeleteProduct, ListMerchantProducts
│       ├── Checkout/                      # GetStorefrontCatalog, GetStorefrontProduct, PlaceCheckoutOrder
│       ├── Payments/                      # UpdatePaymentSettings, InitiatePayment, ProcessPaymentCallback
│       ├── Orders/                        # GetMerchantDashboard, ListMerchantOrders, GetOrderDetail, PrepareOrder
│       ├── Shipping/                      # LookupTracking, GetPublicTracking, ListStoreShipments, AdvanceShipment
│       └── Wallet/                        # GetMerchantWallet
│
├── Storology.Infrastructure/              # Implements Application interfaces
│   ├── Persistence/
│   │   ├── StorologyDbContext.cs          # Identity + Domain DbSets + Wolverine Outbox integration
│   │   ├── Configurations/                # Catalog, Operations, Order, Store fluent EF configs + CHECK constraints
│   │   ├── Migrations/                    # Versioned PostgreSQL migrations
│   │   ├── Repositories/                  # 11 Aggregate Repositories
│   │   ├── Queries/                       # Read-optimized projection query services
│   │   ├── Outbox/                        # WolverineOutboxUnitOfWork
│   │   ├── Inbox/                         # PaymentCallbackInboxRepository
│   │   └── Seed/                          # DemoDataSeeder (Admin + 3 themed stores + orders)
│   ├── Payments/                          # PaymobPaymentGateway (Test-Mode Guard + HMAC-SHA512), FakePaymentGateway, Resolver
│   ├── Services/                          # Auth (IdentityAuthService + TabToken), Caching (HybridCache), Clock, Email (MailKit), Security (DataProtection + HMAC Tracking), Shipping (Mock), Storage (LocalFileStorageService + Magic Bytes)
│   └── BackgroundJobs/                    # ReservationExpiryBackgroundService, PaymentReconciliationBackgroundService
│
└── Storology.Api/                         # Thin HTTP & Real-Time Entry Point
    ├── Controllers/                       # 10 Controllers: Auth, MerchantStore, MerchantProducts, MerchantPayments, MerchantOrders, Storefront, Webhooks, Platform, DevFakePayment, DevShipping
    ├── Hubs/                              # MerchantHub (/hubs/merchant), TrackingHub (/hubs/tracking)
    ├── Middleware/                        # GlobalExceptionHandler, SecurityHeadersMiddleware, TabSessionAuthenticationMiddleware
    ├── Security/                          # SecurityPolicies (Auth/Checkout/Tracking/Upload/Webhook Rate Limiting + RBAC)
    └── uploads/seed/                      # Curated studio product & store cover images
```

### 5.3 Frontend Monorepo Layer Breakdown

```text
frontend/
├── packages/
│   ├── api-client/src/index.ts            # Typed API client, X-Storology-Tab-Token injection, ApiError, all DTOs
│   └── ui/src/
│       ├── index.tsx                      # CustomSelect, StatusBadge, formatEgp, shared UI primitives
│       └── tokens.css                     # Design tokens, responsive grid utilities (.st-resp-*), hover scrollbars
│
├── apps/dashboard/src/                    # React 19 + Vite 6.3 SPA (Merchant & Admin)
│   ├── app/                               # App.tsx (routing + canonical redirects), MerchantLayout.tsx
│   ├── dashboard-typography.css           # Alexandria Variable typography + responsive breakpoints (Mobile/Tablet/Desktop)
│   ├── shared/                            # api.ts (sessionStorage tab token), ProfileAvatarButton.tsx, useMerchantRealtime.ts
│   └── features/
│       ├── auth/ui/LoginPage.tsx          # Login, Sign Up, OTP with Server Code Banner, Auto-bypass active session
│       ├── onboarding/ui/OnboardingPage.tsx  # 5-Step Guided Store Setup Wizard with 3 Theme Previews
│       ├── orders/ui/                     # DashboardPage.tsx (KPIs, sparkline, ellipsis pagination), OrderDetailModal.tsx
│       ├── catalog/ui/                    # ProductsPage.tsx, ProductAddModal.tsx, ProductEditModal.tsx
│       ├── settings/ui/SettingsPage.tsx   # Store Identity, Contact, Cover Uploader, Shipping & Payment Tabs
│       ├── payments/ui/PaymentsPage.tsx   # Paymob Test-Mode Configuration + 1% Commission Calculator
│       ├── shipping/ui/ShippingSimulatorPage.tsx  # Step-by-step Dev Shipment Simulator
│       ├── wallet/ui/WalletPage.tsx       # 1% Commission Ledger & Balance History
│       └── platform/ui/                   # PlatformLayout.tsx, AdminDashboardPage.tsx, OwnerDashboardPage.tsx (Users, Roles, Block Modal)
│
└── apps/storefront/src/                   # Astro 5.7 SSR + React 19 Islands (Landing & Storefronts)
    ├── layouts/BaseLayout.astro           # RTL shell, theme attribute binding, Alexandria font
    ├── styles/storefront-theme.css        # 3-Theme CSS Variables & Distinct Layouts (Fashion, Pharmacy, Accessories)
    ├── shared/                            # api.ts, cart.ts, productImages.ts, storeTheme.ts
    ├── components/                        # StorefrontHeader.astro, StorefrontFooter.astro, PublicProfileIsland.tsx
    ├── features/
    │   ├── catalog/ui/                    # StorefrontCatalogIsland.tsx, ProductPurchaseIsland.tsx
    │   ├── cart/ui/                       # CartBadgeIsland.tsx, CartIsland.tsx
    │   ├── checkout/ui/CheckoutIsland.tsx # Themed Egyptian Checkout + Idempotency-Key
    │   ├── payment/ui/PaymentIsland.tsx   # Paymob Unified Checkout / Dev Fake Payment UI
    │   └── tracking/ui/TrackingIsland.tsx # Live SignalR Tracking Timeline + Order/Phone Lookup
    └── pages/
        ├── index.astro                    # Storology Marketing Landing Page
        ├── s/[...rest].astro              # 301 Redirect legacy /s/* → /store/*
        └── store/[slug]/                  # index.astro, products/[productSlug].astro, cart, checkout, payment, track
```

---

## 6. Verification, Quality Assurance & Proof of Live Execution

This project was not merely written — every layer has been **compiled with zero warnings, automated-tested, CI-verified, and live-tested in production**:

| Verification Layer | Scope | Observed Result |
| :--- | :--- | :--- |
| **Backend Build (`TreatWarningsAsErrors=true`)** | All 8 projects in `Storology.slnx` (`.NET 11`) | **0 Warnings, 0 Errors** (locally & in GitHub Actions CI) |
| **Backend Automated Tests (`xUnit v3` + `NetArchTest`)** | `Storology.Domain.Tests`, `Storology.Application.Tests`, `Storology.Architecture.Tests` | **100% Passing** (locally & in GitHub Actions CI) |
| **Docker Production Image Check** | `backend/Dockerfile` multi-stage Linux build | **Passing** in GitHub Actions CI & live on Railway |
| **Frontend Production Builds** | `@storology/dashboard` (`tsc -b && vite build`) & `@storology/storefront` (`astro build` + `@astrojs/vercel`) | **0 Errors** (locally, in GitHub Actions CI, and in Vercel CD) |
| **Giant Postman E2E Suite (Live Production)** | [`docs/Storology.postman_collection.json`](./Storology.postman_collection.json) executed directly against `https://storology-api-production.up.railway.app` | **98 / 98 Requests Passed · 183 / 183 Assertions Passed · 0 Failed** |
| **Live Production Cloud Services** | Railway (`.NET 11` API + PostgreSQL + Redis 7 + `/data` Volume) + Vercel (Dashboard + Storefront) | **All endpoints verified `HTTP 200`**, seeded data live, Redis L2 cache active (`184ms`) |

### Live Production Endpoints & Demo Credentials

| Component | Live Production URL |
| :--- | :--- |
| **Landing Page** | https://storology-storefront.vercel.app |
| **Fashion Store (`بيت القطن`)** | https://storology-storefront.vercel.app/store/bayt-elqotn |
| **Pharmacy Store (`صيدلية الشفاء`)** | https://storology-storefront.vercel.app/store/alshifa-pharmacy |
| **Accessories Store (`متجر ديمو`)** | https://storology-storefront.vercel.app/store/demo-store |
| **Merchant & Admin Dashboard** | https://storology-dashboard.vercel.app/login |
| **Backend Health Check** | https://storology-api-production.up.railway.app/health |
| **Paymob Test Mode Webhook** | `https://storology-api-production.up.railway.app/api/webhooks/paymob` |

| Role | Email | Password |
| :--- | :--- | :--- |
| **Platform Admin** | `admin@storology.test` | `Storology123!` |
| **Fashion Merchant (`بيت القطن`)** | `mina@baytelqotn.test` | `Storology123!` |
| **Pharmacy Merchant (`صيدلية الشفاء`)** | `pharmacy@storology.test` | `Storology123!` |
| **Accessories Merchant (`متجر ديمو`)** | `demo@storology.test` | `Storology123!` |

---

*Document generated directly from the live, deployed Cycle 1 codebase of Storology (`main` branch).*
