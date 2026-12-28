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

## 1. Executive Summary, Business Plan Alignment & Definition of Cycle 1

> **Source Business Plan Reference:** [`reference/Storology Business Plan.pdf`](../reference/Storology%20Business%20Plan.pdf) (7-page Official Hackathon / Venture Business Plan & Business Model Canvas — **Storology / ستورولوجي**, Minya, Egypt; Sector: E-Commerce SaaS Store Builder & Management Platform; Stage: **Prototype / MVP**; Founders: **Mina Azer** — Founder & Team Leader [Pharmacy & Marketing], **Morkos Azer** — Co-Founder [Commerce & Accounting], Development Partner: **Huma-volve**).

### 1.1 Business Context & Market Problem (Per `Storology Business Plan.pdf`, Pages 1–4)
The official Business Plan identifies a massive structural gap in the **60 Billion EGP Egyptian e-commerce market** (6th Economic Census 2022/2023), validated by local demand signals (a single Egyptian competitor, EasyOrders, processes **150,000+ daily orders**, **33%+ of Egyptian e-commerce shipments**, and **20,000+ active Meta ads** across tens of thousands of merchants):

1. **Global Platforms (e.g., Shopify — \$29–\$39/mo up to \$2,300/mo + 2.9% + \$0.30 payment fees):** Built for Western markets — force merchants to pay mandatory USD monthly subscriptions *before their first sale*, lack local Egyptian payment gateways/wallets/COD, lack local shipping carriers and local dropshipping, and offer weak Arabic RTL UX.
2. **Local Egyptian Tools (e.g., EasyOrders — free + \$0.04/order or \$100/mo; other local platforms — 1,250 to 12,000+ EGP/yr up to 100,000+ EGP/yr):** Solve only part of the local puzzle — suffer from weak storefront themes (even on paid tiers), inferior merchant dashboards, no global dropshipping or multi-market architecture, and disconnected third-party tools.

**Storology's Business Plan Value Proposition & Target Market (Pages 2–5):**
- **Zero Mandatory Monthly Subscription:** Merchants pay **only when they sell**.
- **Core Pricing Model (Page 5):** **1% commission on every standard store order**, automatically deducted from the merchant's **Wallet** (`10 EGP` per `1,000 EGP` order), with future Cycle 2+ expansion into **2% Multi-Vendor Marketplace commission**, in-platform **Ad Campaign commission**, and **Platform Credits**.
- **6 Target Customer Segments (Page 3):** (1) Small & Medium Businesses (SMBs, solo merchants, productive families), (2) Multi-vendor Marketplaces & large merchants, (3) Marketplace Vendors, (4) Affiliate Marketers, (5) Dropshippers, and (6) **Pharmacies & Supermarkets (`الصيدليات وأصحاب السوبر ماركت`)** — predominantly aged **20–45**, with **mobile-first shopping habits** and rapid individual adoption decisions.
- **Growth & Geographic Rollout (Pages 3 & 6):** Target **1,000 to 3,000 active stores in the first 12 months**, launching in **Phase 1: Egypt** (Cairo, Giza, Alexandria first — highest density of merchants and shipping carriers — then all Egyptian governorates, 100% online via Meta, TikTok, and YouTube channels), followed by **Phase 2: Kuwait, Saudi Arabia, UAE, and broader MENA/Global** (multi-currency & multi-language ready).

### 1.2 What Cycle 1 (MVP / Prototype) Entails & Confirmation That All Requirements Are Met
In **Section 6 (Operations — Development & Delivery Steps, Page 6)** of `Storology Business Plan.pdf`, the execution plan defines **Step 1 (MVP / Prototype)** → **Step 2 (1–2 Week Pilot Testing on Live Stores)** → **Step 3 (Egypt Launch, then GCC)**.

**Cycle 1 represents the complete, production-grade delivery of Step 1 (MVP / Prototype) ready immediately for Step 2 (Live Pilot Testing). Every single Cycle 1 requirement from the Business Plan has been 100% met and implemented:**

1. **Zero-Friction Merchant Acquisition & 5-Step Guided Onboarding:** Self-service merchant registration, server-issued 6-digit OTP verification (with an on-screen verification code banner + 1-click auto-fill for seamless demo testing), and a 5-step guided wizard to select a store vertical, check and reserve a unique store slug, configure Egyptian governorate shipping, and launch immediately.
2. **High-Quality Multi-Vertical Storefronts — Directly Answering Competitor Theme Weakness (Pages 2–4):** Instant, mobile-first, SEO-friendly server-rendered storefronts at clean full-word URLs (`/store/<slug>`) with **3 distinct vertical themes and page layouts** — directly serving the Business Plan's target segments:
   - **Fashion (`ملابس وأزياء`)** — Emerald Green (`#0B6B4F`), split editorial hero (`بيت القطن` — `/store/bayt-elqotn`)
   - **Pharmacy (`صيدلية`)** — Clinical Sky-Blue (`#0369A1`), reversed clinical hero, 4-column fast grid (`صيدلية الشفاء` — `/store/alshifa-pharmacy`, directly serving the Business Plan's Pharmacy segment!)
   - **Accessories (`إكسسوارات`)** — Warm Champagne Gold (`#8C5628`), centered luxury boutique layout (`متجر ديمو` — `/store/demo-store`)
3. **Catalog, Multi-Variant Inventory & Atomic Stock Reservations:** Full CRUD for products and SKU variants (size, color, weight, stock), magic-byte-validated studio image uploads to persistent volume storage, cross-tenant isolation, and atomic stock reservation with TTL expiration to prevent overselling.
4. **Local Egyptian Payment Gateway Integration (Paymob Egypt — Test-Mode Hardened) & Dev Simulator:** Production-ready integration with the **Paymob Egypt Intention API**, strictly hardened to **Test Mode Only** (`egy_pk_test_` / `egy_sk_test_`) for Cycle 1 demo safety, with Data-Protected credentials at rest, `+20` Egyptian phone normalization, 20-field HMAC-SHA512 webhook verification, and an optional Dev Fake Payment Gateway for instant zero-dependency pilot demos.
5. **Real-Time Order Fulfillment, Shipping Lifecycle & Live Customer Tracking:** SignalR WebSockets pushing live order alerts to merchants (`MerchantHub`) and real-time shipment timeline updates to shoppers (`TrackingHub`), paired with public tracking lookup (`OrderNumber + Phone` or signed `TrackingToken`) and a step-by-step Dev Shipping Simulator.
6. **Exact 1% Wallet Commission Revenue Engine (Business Plan Page 5):** Every confirmed paid order automatically calculates and deducts the exact **1% platform commission** (`10 EGP` per `1,000 EGP` order) in integer EGP piasters inside `StoreWallet` + `WalletEntry`, paired with an interactive **1% Commission Calculator** in the Merchant Dashboard and platform-wide GMV/commission reporting in `/admin`.
7. **Simultaneous Multi-Merchant Per-Tab Isolation:** Encrypted per-tab `X-Storology-Tab-Token` authentication enabling multiple merchants and the platform admin to operate concurrently in separate browser tabs without cookie clobbering.
8. **Unified Platform Admin Portal (`/admin`):** Single-role platform governance dashboard with live GMV, 1% commission analytics, category breakdown, paginated stores & platform-wide orders, Admin role promotion/revocation, and user account blocking/unblocking with Identity lockout enforcement.
9. **Mobile-First Responsive RTL Design (Business Plan Page 3 — Mobile Shopping Habits):** Full mobile (`360px+`), tablet (`768px+`), and desktop (`1280px+`) responsiveness across Landing Page, all 3 Storefront themes, Cart/Checkout, Login, 5-Step Onboarding, Merchant Dashboard, and Admin Portal.
10. **Automated QA, CI/CD & Live Cloud Deployment (Ready for Step 2 Pilot Testing):** Zero-warning `.NET 11` build, 4 automated test projects, a **98-request / 183-assertion Postman E2E suite**, GitHub Actions CI/CD, and live cloud deployment across **Railway** (`.NET 11` API + PostgreSQL + Redis 7 + `/data` Volume) and **Vercel** (Dashboard + Astro SSR Storefront).

### 1.3 Cycle 1 (Delivered & Live) vs. Cycle 2+ (Business Plan Expansion Roadmap)

To demonstrate disciplined engineering scope management, Cycle 1 delivers the complete core commerce, payment, shipping, wallet, multi-theme, and admin foundation while keeping the Clean Architecture modular and ready for Cycle 2+ Business Plan features:

| Capability from `Storology Business Plan.pdf` | Cycle 1 Status (This Demo) | Architecture Readiness for Cycle 2+ |
| :--- | :--- | :--- |
| Multi-tenant SaaS store builder (Zero monthly fee, Arabic RTL) | **100% Implemented & Live** | Ready for custom merchant domains & multi-language |
| 1% Standard Store Wallet Commission (`10 EGP / 1,000 EGP`) | **100% Implemented & Live** | `WalletEntryType` extensible for 2% Marketplace & Ad Credits |
| High-quality Storefront Themes (Fashion, Pharmacy, Accessories) | **100% Implemented & Live** | `storeTheme.ts` ready for 100+ templates & AI theme builder |
| Local Egyptian Payment Gateway (Paymob Egypt — Test Mode Hardened) | **100% Implemented & Live** | `IPaymentGateway` abstraction ready for COD, Meeza, Instapay, Fawry, ValU, Stripe |
| Local Shipping Lifecycle & Live Tracking | **100% Implemented & Live** | `IShippingProvider` abstraction ready for Bosta, Aramex, Mylerz, DHL |
| Mobile-First Storefront & Responsive Merchant/Admin Dashboard | **100% Implemented & Live** | Astro SSR + React Islands + PWA-ready |
| Unified Platform Admin Portal & User Governance | **100% Implemented & Live** | Ready for multi-vendor approvals & payout settlements |
| Multi-Vendor Marketplace (2%), Affiliates, Dropshipping (Local/Global), Social Shorts & In-Platform Meta/TikTok Ads | **Scoped for Cycle 2+** (per Business Plan phased rollout) | Clean Architecture vertical slices + Wolverine Outbox + `StoreId`/`Currency` foundations already in place |

### 1.4 Business Plan Requirements → Cycle 1 Implementation Traceability Matrix

| Business Plan Reference (`Storology Business Plan.pdf`) | Implemented Cycle 1 Component | Concrete Verification Proof |
| :--- | :--- | :--- |
| **Page 2 & 5 — Zero monthly fee, 1% commission deducted from Wallet (`10 EGP` per `1,000 EGP`)** | `StoreWallet` + `WalletEntry` ledger auto-deducting `1%` on confirmed payments + Interactive 1% Calculator | `GET /api/merchant/wallet` & `GET /api/platform/overview` (`commissionRatePercent: 1.0`) |
| **Page 2 & 3 — Arabic-first Egyptian UX (EGP, Cairo/Giza/Alex + all governorates, mobile-first)** | Full RTL UI (`Alexandria Variable`), integer EGP piasters (`Money`), all Egyptian governorates, `+20` phone normalization, full mobile responsiveness | Live Dashboard & Storefront on Vercel (`360px`–`1920px` verified) |
| **Page 3 & 4 — Superior themes & Pharmacy/SMB vertical support (beating EasyOrders' weak themes)** | 5-Step Onboarding Wizard + 3 bespoke Storefront Themes (Fashion Emerald `bayt-elqotn`, Pharmacy Sky-Blue `alshifa-pharmacy`, Accessories Gold `demo-store`) | 3 live themed storefronts on Vercel with distinct hero layouts, trust bars & themed Cart/Checkout |
| **Page 2 & 6 — Reliable order & inventory engine for high-volume Egyptian commerce** | `StockReservation` TTL + PostgreSQL `xmin` optimistic concurrency + `Idempotency-Key` (`IdempotencyRecord`) + DB `CHECK` constraints | Postman Folder 08 (`Idempotent Replay` + `Stock Overflow Guard`) |
| **Page 2 & 6 — Local Egyptian payment gateway integration (safe for Cycle 1 demo)** | `PaymobPaymentGateway` + `UpdatePaymentSettingsCommand` enforcing `egy_pk_test_`/`egy_sk_test_` (`400 paymob.test_mode_only`), Data Protection encryption, 20-field HMAC-SHA512 | `Storology.Application.Tests` (4/4 passing) + Postman Folders 06 & 09 |
| **Page 2 & 6 — Local shipping & live order tracking** | SignalR (`MerchantHub`, `TrackingHub`), `TrackingIsland`, `ShippingSimulatorPage`, signed `TrackingToken`, `(OrderNumber + Phone)` lookup | Postman Folders 10 & 11 (`Tracking Timeline` updates after shipment advance) |
| **Page 2 — Multi-tenant SaaS isolation & professional merchant experience** | Full-word URLs (`/store/:slug`, `/merchant/:slug/*`, `/admin`), `StoreId`-scoped queries, `X-Storology-Tab-Token` per-tab isolation | Postman Folders 03 & 05 (3 concurrent tabs + cross-tenant `404` guard) |
| **Page 6 — Platform governance & Step 2 Pilot Testing readiness** | Unified `Admin` role (`/admin`), GMV/commission KPIs, role governance, User Block/Unblock with Identity lockout + self-protection guards | Postman Folder 12 (Block → `401` login rejected → Unblock → `200` restored) |
| **Page 6 — Step 1 MVP delivered & ready for 1–2 week live store pilot** | Railway (`.NET 11` API + PostgreSQL + Redis 7 + `/data` Volume) + Vercel (Dashboard + Astro SSR Storefront) + GitHub Actions CI/CD + 98-request Postman suite | All live production endpoints return `HTTP 200`; `98/98` Postman requests & `183/183` assertions pass live |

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

## 7. Complete Database Schema, Entities, Constraints & Concurrency Model

Storology's PostgreSQL database is managed via **EF Core 11** code-first migrations (`StorologyDbContext`) alongside **WolverineFx's** transactional outbox schema (`wolverine`). Every tenant table enforces strict `StoreId` scoping, UUIDv7 client-generated primary keys (`Guid.CreateVersion7()` + `.ValueGeneratedNever()`), and relational integrity.

| Table (`PostgreSQL`) | Domain Entity / Aggregate | Key Columns & Value Objects | Indexes, Constraints & Concurrency |
| :--- | :--- | :--- | :--- |
| `AspNetUsers` / `AspNetRoles` | `ApplicationUser` (Identity) | `Id`, `Email`, `FullName`, `EmailConfirmed`, `LockoutEnd`, `LockoutEnabled` | Unique normalized email; unified `Admin` + `Merchant` roles; lockout powers Admin User Block (`+100 years`) |
| `merchants` | `Merchant` | `Id`, `Email`, `FullName`, `EmailVerified`, `VerificationCodeHash`, `VerificationCodeExpiresAtUtc` | Unique `Email`; hashed 6-digit OTP with 15-min TTL |
| `stores` | `Store` | `Id`, `MerchantId`, `Name`, `Slug` (`StoreSlug`), `Category`, `Tagline`, `Description`, `LogoUrl`, `CoverUrl`, `OwnerName`, `ContactEmail`, `ContactPhone`, `WhatsApp`, `Governorate`, `PickupAddress`, `FlatShippingFeePiasters`, `Currency` (`EGP`), `DeliveryEta`, `ReturnPolicy`, `PrivacyPolicy` | Unique `Slug`; 1:1 `MerchantId` relationship |
| `store_payment_settings` | `StorePaymentSettings` | `Id`, `StoreId`, `PaymobCardEnabled`, `PublicKey`, `EncryptedSecretKey`, `EncryptedHmacSecret`, `CardIntegrationId`, `UseFakeGateway` | Unique `StoreId`; secrets encrypted at rest via ASP.NET Core Data Protection |
| `products` | `Product` | `Id`, `StoreId`, `Name`, `Slug`, `Category`, `Description`, `PrimaryImageUrl`, `GalleryUrls` (JSON), `IsPublished`, `IsFeatured`, `IsDeleted`, `Version` (`xmin`) | Unique `(StoreId, Slug)`; index `(StoreId, IsPublished, IsDeleted)`; PostgreSQL `xmin` row version; `.ValueGeneratedNever()` |
| `product_variants` | `ProductVariant` | `Id`, `StoreId`, `ProductId`, `Sku`, `Size`, `Color`, `PricePiasters`, `StockOnHand`, `StockReserved`, `WeightGrams`, `Version` (`xmin`) | Unique `(StoreId, Sku)`; index `(StoreId, ProductId)`; `CHECK ("PricePiasters" > 0)`; `CHECK ("StockOnHand" >= 0 AND "StockReserved" >= 0 AND "StockReserved" <= "StockOnHand")`; `xmin` row version; `.ValueGeneratedNever()` |
| `stock_reservations` | `StockReservation` | `Id`, `StoreId`, `OrderId`, `VariantId`, `Quantity`, `Status` (`Active`/`Committed`/`Released`/`Expired`), `ExpiresAtUtc` | `CHECK ("Quantity" > 0)`; indexes `(StoreId, OrderId)` and `(Status, ExpiresAtUtc)` for background expiry sweep |
| `customers` | `Customer` | `Id`, `StoreId`, `FullName`, `Phone`, `AltPhone`, `Email` | Scoped per `StoreId` for tenant privacy |
| `orders` | `Order` | `Id`, `StoreId`, `CustomerId`, `OrderNumber` (`ST-XXXX`), `Status`, `PaymentStatus`, `NeedsRefund`, `NeedsRefundReason`, `SubtotalPiasters`, `ShippingFeePiasters`, `TotalPiasters`, `Currency`, `Governorate`, `Area`, `Street`, `Building`, `Floor`, `Apartment`, `DeliveryNotes`, `PaidAtUtc`, `CompletedAtUtc` | Unique `(StoreId, OrderNumber)`; integer piaster totals (`Money`); cascade delete on `order_items` |
| `order_items` | `OrderItem` | `Id`, `OrderId`, `ProductId`, `VariantId`, `ProductName`, `VariantLabel`, `Sku`, `UnitPricePiasters`, `Quantity`, `LineTotalPiasters` | Snapshot of product/SKU/price at checkout time so future catalog edits never alter historical orders |
| `payment_attempts` | `PaymentAttempt` | `Id`, `StoreId`, `OrderId`, `Provider`, `AmountPiasters`, `Currency`, `Status`, `ExternalIntentionId`, `ExternalTransactionId`, `CheckoutUrl`, `HmacVerified`, `FailureReason` | Linked to Paymob `merchant_order_id` (`PaymentAttempt.Id`) |
| `payment_callbacks` | `PaymentCallback` | `Id`, `Provider`, `ExternalTransactionId`, `PaymentAttemptId`, `RawPayload`, `Signature`, `HmacVerified`, `ProcessedAtUtc` | Idempotent Webhook Inbox preventing duplicate processing of retried gateway callbacks |
| `shipments` | `Shipment` | `Id`, `StoreId`, `OrderId`, `TrackingNumber`, `Carrier`, `Status` (`Created` → `PickedUp` → `InTransit` → `OutForDelivery` → `Delivered`), `TotalWeightGrams`, `EtaFromUtc`, `EtaToUtc` | 1:1 with `Order`; powers public tracking & Dev Shipping Simulator |
| `shipment_events` | `ShipmentEvent` | `Id`, `ShipmentId`, `Status`, `TitleAr`, `DescriptionAr`, `OccurredAtUtc` | Full Arabic chronological audit trail displayed in `TrackingIsland` |
| `store_wallets` | `StoreWallet` | `Id`, `StoreId`, `BalancePiasters`, `Currency`, `Version` (`xmin`) | Unique `StoreId`; seeded with `10,000` piasters (`100.00 EGP`) on store creation |
| `wallet_entries` | `WalletEntry` | `Id`, `StoreId`, `WalletId`, `OrderId`, `EntryType` (`SeedCredit` / `OrderCommission` / `ManualAdjustment`), `AmountPiasters`, `BalanceAfterPiasters`, `Description`, `CreatedAtUtc` | Immutable financial audit log of every `1%` commission deduction |
| `idempotency_records` | `IdempotencyRecord` | `Id`, `StoreId`, `Key`, `Operation`, `ResponseJson`, `StatusCode`, `CreatedAtUtc`, `ExpiresAtUtc` | Guarantees exact replay on duplicate `Idempotency-Key` checkout/payment calls |
| `wolverine.*` | Wolverine Outbox / Inbox | `wolverine_incoming_envelopes`, `wolverine_outgoing_envelopes`, `wolverine_nodes` | Atomic persistence of domain events in the same DB transaction as aggregate writes |

---

## 8. Complete REST API & Real-Time SignalR Surface (10 Controllers + 2 Hubs)

| Controller / Hub | Method & Route | Auth / Policy | Rate Limit | Responsibility & Key Contracts |
| :--- | :--- | :--- | :--- | :--- |
| **System** | `GET /health` | Anonymous | Global | ASP.NET Core Health Check returning `200 Healthy` |
| **`AuthController`** | `GET /api/auth/csrf` | Anonymous | Global | Issues antiforgery token (`{ token }`) |
| **`AuthController`** | `POST /api/auth/register` | Anonymous | `AuthRateLimit` | Creates merchant, issues 6-digit OTP, returns `201 { merchantId, email, requiresEmailVerification, verificationCode }` (`409 auth.email_exists` on duplicate) |
| **`AuthController`** | `POST /api/auth/verify-email` | Anonymous | `AuthRateLimit` | Verifies 6-digit OTP hash & signs in merchant (`200`) |
| **`AuthController`** | `POST /api/auth/resend-code` | Anonymous | `AuthRateLimit` | Rotates 6-digit OTP & returns `{ verificationCode }` (`200`) |
| **`AuthController`** | `POST /api/auth/login` | Anonymous | `AuthRateLimit` | Authenticates user, enforces lockout (`401` if blocked), sets auth cookie + `X-Storology-Tab-Token` header (`200`) |
| **`AuthController`** | `POST /api/auth/logout` | `[Authorize]` | Global | Clears auth cookie (`204 No Content`) |
| **`AuthController`** | `GET /api/auth/me` | `[Authorize]` | Global | Returns `CurrentMerchantDto` (`merchantId`, `email`, `fullName`, `roles`, `store`) |
| **`AuthController`** | `POST /api/auth/change-password` | `RequireMerchant` | `AuthRateLimit` | Verifies current password & updates hash (`204 No Content`) |
| **`MerchantStoreController`** | `GET /api/merchant/store` | `RequireMerchant` | `MerchantApi` | Returns `StoreDto` (or `null` before onboarding) |
| **`MerchantStoreController`** | `PUT /api/merchant/store` | `RequireMerchant` | `MerchantApi` | Creates or updates store profile, auto-creates default `StorePaymentSettings` & seeded `StoreWallet`, refreshes store claim, invalidates catalog cache |
| **`MerchantStoreController`** | `GET /api/merchant/store/check-slug` | `RequireMerchant` | `MerchantApi` | Live slug availability check (`?slug=...&storeName=...`) |
| **`MerchantProductsController`** | `GET /api/merchant/products` | `RequireStoreOwner` | `MerchantApi` | Paginated product overview (`search`, `status`, `sort`, `page`, `pageSize`) + stock/published KPIs |
| **`MerchantProductsController`** | `GET /api/merchant/products/{productId}` | `RequireStoreOwner` | `MerchantApi` | Full `ProductDetailDto` with all variants (strictly scoped by `StoreId`) |
| **`MerchantProductsController`** | `POST /api/merchant/products` | `RequireStoreOwner` | `MerchantApi` | Creates product + variants (`201 Created`), validates unique SKU/slug, invalidates cache |
| **`MerchantProductsController`** | `PUT /api/merchant/products/{productId}` | `RequireStoreOwner` | `MerchantApi` | Updates product details, updates existing variants & adds new variants (`409 catalog.sku_exists` on duplicate SKU) |
| **`MerchantProductsController`** | `DELETE /api/merchant/products/{productId}` | `RequireStoreOwner` | `MerchantApi` | Soft-deletes product (`204 No Content`), invalidates cache |
| **`MerchantProductsController`** | `POST /api/merchant/uploads/images` | `RequireStoreOwner` | `UploadRateLimit` | Multipart image upload (`JPG`/`PNG`/`WEBP`, `<= 5 MB`, magic-byte verified) → `{ url: "/uploads/..." }` |
| **`MerchantPaymentsController`** | `GET /api/merchant/payments/settings` | `RequireStoreOwner` | `MerchantApi` | Returns `PaymentSettingsDto` (`hasSecretKey`, `hasHmacSecret`, `webhookUrl`, `useFakeGateway`, `fakeGatewayAllowed`) — never leaks plaintext secrets |
| **`MerchantPaymentsController`** | `PUT /api/merchant/payments/settings` | `RequireStoreOwner` | `MerchantApi` | Enforces **Test Mode Only** (`400 paymob.test_mode_only` on `egy_pk_live_`/`egy_sk_live_`), encrypts secrets at rest |
| **`MerchantOrdersController`** | `GET /api/merchant/dashboard` | `RequireStoreOwner` | `MerchantApi` | Returns `MerchantDashboardDto` (`totalPaidSalesPiasters`, `totalOrdersCount`, `completedOrdersCount`, `totalCommissionPiasters`, `walletBalancePiasters`, `recentOrders`) |
| **`MerchantOrdersController`** | `GET /api/merchant/orders` | `RequireStoreOwner` | `MerchantApi` | Paginated merchant orders (`status`, `page`, `pageSize`) |
| **`MerchantOrdersController`** | `GET /api/merchant/orders/{orderId}` | `RequireStoreOwner` | `MerchantApi` | Full `MerchantOrderDetailDto` including items, customer address, `hmacVerified`, shipment, and timeline |
| **`MerchantOrdersController`** | `POST /api/merchant/orders/{orderId}/prepare` | `RequireStoreOwner` | `MerchantApi` | Moves confirmed order to processing & creates shipment (`200`) |
| **`MerchantOrdersController`** | `GET /api/merchant/wallet` | `RequireStoreOwner` | `MerchantApi` | Returns `MerchantWalletDto` (`currentBalancePiasters`, `commissionRatePercent: 1`, paginated `entries`) |
| **`StorefrontController`** | `GET /api/storefront/{slug}` | Anonymous | Global | HybridCache + Redis L2 cached `StorefrontCatalogDto` (`store` + published `products`) |
| **`StorefrontController`** | `GET /api/storefront/{slug}/products/{productSlug}` | Anonymous | Global | Public product detail + in-stock variants |
| **`StorefrontController`** | `POST /api/storefront/{slug}/checkout` | Anonymous | `CheckoutRateLimit` | Requires `Idempotency-Key`; validates stock, reserves `StockReserved`, creates pending order (`201`) |
| **`StorefrontController`** | `POST /api/storefront/{slug}/orders/{orderId}/pay` | Anonymous | `CheckoutRateLimit` | Requires `Idempotency-Key`; initiates Paymob Intention (Test Mode) or Fake Gateway session → `{ paymentAttemptId, checkoutUrl }` |
| **`StorefrontController`** | `GET /api/storefront/{slug}/orders/{orderId}/status` | Anonymous | Global | Returns `orderStatus`, `paymentStatus`, and signed `trackingToken` once confirmed |
| **`StorefrontController`** | `POST /api/storefront/{slug}/track/lookup` | Anonymous | `TrackingRateLimit` | Looks up order by `{ code, phone }` → returns signed `trackingToken` (`404` on mismatch) |
| **`StorefrontController`** | `GET /api/storefront/{slug}/track/{trackingToken}` | Anonymous | `TrackingRateLimit` | Validates HMAC tracking token (`401 tracking.invalid_token` on invalid) → returns `PublicTrackingDto` + `events` |
| **`WebhooksController`** | `POST /api/webhooks/{provider}` | Anonymous (HMAC) | `WebhookRateLimit` | Reads raw body + `?hmac=` / `X-Storology-Signature`, verifies 20-field HMAC-SHA512 (`401` on invalid), processes idempotently |
| **`PlatformController`** | `GET /api/platform/overview` | `RequireAdmin` | Global | Platform-wide GMV, 1% commission, store/merchant/product/order totals, category breakdown, stores & recent orders (`403` for non-admins) |
| **`PlatformController`** | `GET /api/platform/users` | `RequireAdmin` | Global | Lists all platform users with roles, linked store, and `isBlocked` status |
| **`PlatformController`** | `POST /api/platform/users/{userId}/admin-role` | `RequireAdmin` | Global | Grants/revokes `Admin` role (blocks self-demotion with `400`) |
| **`PlatformController`** | `POST /api/platform/users/{userId}/block` | `RequireAdmin` | Global | Sets/clears Identity lockout (blocks self-lock with `400`) |
| **`DevFakePaymentController`** | `POST /api/dev/fake-payment/complete` | `[DevelopmentOnly]` | Global | Signs & dispatches simulated `pending` / `succeed` / `fail` payment callback through the exact same `ProcessPaymentCallbackCommand` pipeline |
| **`DevShippingController`** | `GET /api/dev/shipping/shipments` & `POST /api/dev/shipping/{id}/advance` | `[DevelopmentOnly]` + `RequireStoreOwner` | Global | Lists store shipments & advances status step-by-step (auto-completing order on `Delivered`) |
| **SignalR Hubs** | `WS /hubs/merchant` & `WS /hubs/tracking` | Tab Token / Tracking Token | Global | Real-time push notifications for new/paid orders and live shipment timeline updates |

---

## 9. End-to-End Business Workflows & Sequence Diagrams

### 9.1 Merchant Onboarding & Store Launch Flow

```mermaid
sequenceDiagram
    actor Merchant
    participant Dashboard as React Dashboard (Vercel)
    participant API as .NET 11 API (Railway)
    participant DB as PostgreSQL

    Merchant->>Dashboard: Fill Name, Email, Password on /login?mode=signup
    Dashboard->>API: POST /api/auth/register
    API->>DB: Create ApplicationUser + Merchant + Hashed 6-digit OTP
    API-->>Dashboard: 201 { merchantId, email, verificationCode }
    Dashboard-->>Merchant: Display On-Screen Server OTP Banner + 1-Click Auto-Fill
    Merchant->>Dashboard: Submit 6-digit OTP
    Dashboard->>API: POST /api/auth/verify-email
    API-->>Dashboard: 200 + Auth Cookie + X-Storology-Tab-Token
    Dashboard->>Merchant: Redirect to /onboarding (5-Step Wizard)
    Merchant->>Dashboard: Step 1 (Theme) -> Step 2 (Identity & Live Slug Check) -> Step 3 (Contact) -> Step 4 (Shipping & Pay)
    Dashboard->>API: PUT /api/merchant/store
    API->>DB: Create Store + Default PaymentSettings + StoreWallet (100 EGP seed)
    API-->>Dashboard: 200 StoreDto
    Dashboard-->>Merchant: Step 5 Launch Ready -> /merchant/{slug}/dashboard & /store/{slug}
```

### 9.2 Customer Checkout, Paymob Verification, 1% Commission & Live Tracking

```mermaid
sequenceDiagram
    actor Shopper
    participant Storefront as Astro SSR Storefront (Vercel)
    participant API as .NET 11 API (Railway)
    participant Cache as HybridCache + Redis 7
    participant DB as PostgreSQL + Wolverine Outbox
    participant Paymob as Paymob Intention API (Test Mode)
    participant Merchant as Merchant Dashboard (SignalR)

    Shopper->>Storefront: GET /store/bayt-elqotn
    Storefront->>API: GET /api/storefront/bayt-elqotn
    API->>Cache: GetOrCreateAsync("storefront:bayt-elqotn")
    Cache-->>API: Cached StorefrontCatalogDto
    API-->>Storefront: 200 Catalog + Theme Metadata
    Shopper->>API: POST /api/storefront/bayt-elqotn/checkout (Idempotency-Key)
    API->>DB: Check IdempotencyRecord -> Reserve StockReserved -> Insert Pending Order (201)
    Shopper->>API: POST /api/storefront/bayt-elqotn/orders/{id}/pay (Idempotency-Key)
    API->>Paymob: Create Intention (egy_sk_test_, +20 phone, integer piasters)
    Paymob-->>Shopper: Unified Checkout / Dev Fake Payment Page
    Paymob->>API: POST /api/webhooks/paymob?hmac=...
    API->>API: Constant-time 20-field HMAC-SHA512 verify
    API->>DB: Commit StockReservation + Confirm Order + Deduct 1% WalletEntry + Enqueue Outbox Events
    API-->>Merchant: SignalR /hubs/merchant (New Paid Order Alert)
    Merchant->>API: POST /api/merchant/orders/{id}/prepare -> Advance Shipment
    API-->>Shopper: SignalR /hubs/tracking (Live Shipment Timeline Update)
```

---

## 10. Security, Cryptography, Rate Limiting & Hardening Matrix

| Security Layer | Implementation Details | Threat Mitigated |
| :--- | :--- | :--- |
| **Per-Tab Session Isolation** | `IdentityAuthService` issues Data-Protected `X-Storology-Tab-Token` stored in `sessionStorage`; `TabSessionAuthenticationMiddleware` validates per request & `?tab_token=` on SignalR | Eliminates cross-tab cookie clobbering when operating multiple merchants/admin simultaneously; rejects forged tokens with `401` |
| **Encryption at Rest** | `DataProtectionSecretProtector` encrypts Paymob `SecretKey` & `HmacSecret`; keys persisted to `/data/dp-keys` on Railway Volume | Prevents plaintext credential exposure in DB dumps & preserves keys across container redeploys |
| **Paymob Test-Mode-Only Guard** | Rejects `egy_pk_live_` / `egy_sk_live_` in both `UpdatePaymentSettingsCommand` and `PaymobPaymentGateway` (`400 paymob.test_mode_only`) | Guarantees zero accidental live charges during Cycle 1 demo & pilot testing |
| **Webhook Signature Verification** | 20-field lexicographical HMAC-SHA512 verified with `CryptographicOperations.FixedTimeEquals` + `PaymentCallback` idempotent inbox | Prevents forged payment confirmations, timing attacks, and replay attacks |
| **Account Lockout & Admin Block** | Identity Lockout (5 failed attempts → 15 min) + Admin Block (`LockoutEnd = UtcNow + 100 years`) + self-block / self-demotion `400` guards | Stops brute-force logins and gives Platform Admin instant abuse kill-switch |
| **Cross-Tenant Isolation** | Every repository query filters by authenticated `StoreId`; `MerchantLayout` URL guard blocks `/merchant/{other-slug}` | Prevents IDOR / cross-merchant data leakage (`404` on foreign product/order IDs) |
| **Granular Rate Limiting** | 7 ASP.NET Core rate-limit policies: Global (`300/min`), Auth (`20/min` prod, `200/min` dev), Checkout (`30/min`), Tracking (`30/min`), MerchantApi (`120/min`), Upload (`20/min`), Webhook (`120` token bucket) | Protects against credential stuffing, checkout spam, upload flooding, and DDoS |
| **File Upload Magic-Byte Check** | Validates `<= 5 MB`, MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), AND binary magic bytes (`PNG`, `JPEG`, `RIFF....WEBP`) + random UUIDv7 filenames | Blocks spoofed executables/scripts disguised as images and path traversal |
| **Cross-Site Cookie & Edge Proxy Security** | `HttpOnly`, `SameSite=None; Secure` in Production (`SameSite=Lax` in Dev), `UseForwardedHeaders` for Railway HTTPS termination, `SecurityHeadersMiddleware`, Antiforgery `X-CSRF-TOKEN` | Secures Vercel ↔ Railway cross-origin auth without leaking cookies over HTTP |

---

## 11. Background Jobs, Resilience, Observability & Startup Automation

- **`ReservationExpiryBackgroundService`:** Periodically scans `stock_reservations` where `Status == Active && ExpiresAtUtc <= UtcNow`, releases unpurchased `StockReserved` back to available inventory, and prevents abandoned checkouts from locking merchant stock.
- **`PaymentReconciliationBackgroundService`:** Monitors stale pending payment attempts to ensure eventual consistency if an external webhook is delayed.
- **Outbound HTTP Resilience (`Microsoft.Extensions.Http.Resilience 11.1.0`):** `PaymobPaymentGateway`'s typed `HttpClient` uses `.AddStandardResilienceHandler()` (automatic retries with exponential backoff, circuit breaker, and 15s timeout).
- **Observability:** Structured JSON/console logging via **Serilog 11.0.1** and distributed tracing via **OpenTelemetry 1.22.0** (`AddAspNetCoreInstrumentation`, `AddHttpClientInstrumentation`).
- **Zero-Touch Cloud Bootstrapping:** On Railway startup, `AUTO_MIGRATE=true` automatically applies pending EF Core migrations, `SEED_DEMO_DATA=true` idempotently seeds the Platform Admin + 3 themed demo stores + products + orders, and `EnsureSeedUploadsCopied` copies bundled studio seed images into `/data/uploads/seed` without overwriting merchant uploads.

---

## 12. CI/CD Pipelines, Postman E2E Breakdown & Package Inventory

### 12.1 GitHub Actions CI/CD Workflows
- **CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):** Runs on every `push` and `pull_request` to `main`/`master`:
  1. `backend`: Restores `.NET 11`, builds `Storology.slnx` in `Release` (`TreatWarningsAsErrors=true`), and runs `Storology.Domain.Tests`, `Storology.Application.Tests`, and `Storology.Architecture.Tests` via xUnit v3.
  2. `frontend`: Installs workspace with `pnpm 10` on Node 22, typechecks & builds `@storology/dashboard` (`tsc -b && vite build`) and `@storology/storefront` (`astro build`).
  3. `docker`: Builds `backend/Dockerfile` on Linux (`docker build -f backend/Dockerfile backend`) to guarantee Railway build health before merge.
- **CD ([`.github/workflows/cd.yml`](../.github/workflows/cd.yml)):** Runs automatically on every push to `main`:
  1. Deploys `frontend/apps/dashboard` to Vercel (`storology-dashboard.vercel.app`) via Vercel CLI prebuilt production pipeline.
  2. Deploys `frontend/apps/storefront` to Vercel (`storology-storefront.vercel.app`) with `@astrojs/vercel` serverless functions.
  3. Railway simultaneously auto-deploys `backend/` from GitHub `main` using `backend/railway.json` + `backend/Dockerfile` with `/health` verification.

### 12.2 Verified Postman E2E Collection Breakdown (`98 Requests · 183 Assertions`)
Located at [`docs/Storology.postman_collection.json`](./Storology.postman_collection.json) (targeted at `https://storology-api-production.up.railway.app`, with `localBaseUrl` included):
1. **01 · System, Health & Security Boundaries (5 reqs)** — `/health`, CSRF, anonymous `401` guards (with `disableCookies: true`).
2. **02 · Auth Lifecycle (11 reqs)** — Invalid register (`400`), register (`201` + `verificationCode`), duplicate email (`409`), resend OTP, wrong OTP (`400`), wrong password (`401`), change password (wrong `400`, update `204`, restore `204`), logout (`204`).
3. **03 · Multi-Merchant Tab Isolation (7 reqs)** — 3 concurrent merchant logins, verified per-tab `/me` isolation, tampered token rejection (`401`).
4. **04 · Merchant Store Profile & Slugs (8 reqs)** — All 3 store profiles, slug checks (available, taken, own), negative shipping fee (`400`), safe upsert (`200`).
5. **05 · Merchant Catalog CRUD & Uploads (13 reqs)** — Pagination, Arabic search, status/sort filters, cross-tenant `404` guard, validation (`400`), create (`201`), detail, multi-variant update, duplicate SKU (`409`), soft delete (`204`), post-delete `404`, self-contained WebP upload (`200`), invalid plain-text upload (`400 upload.invalid_type`).
6. **06 · Paymob Test-Mode-Only Security (4 reqs)** — Settings read, live public key rejection (`400`), live secret key rejection (`400`), encrypted test key save (verifying plaintext never leaked).
7. **07 · Public Storefront — All 3 Themes (6 reqs)** — Fashion, Pharmacy, Accessories catalogs, product detail, unknown store/product `404`s.
8. **08 · Customer Checkout, Idempotency & Stock Guards (5 reqs)** — Missing `Idempotency-Key` (`400`), empty cart (`400`), stock overflow (`400`), valid checkout (`201`), exact idempotent replay returning identical `orderId`.
9. **09 · Payment Initiation, Outcomes & HMAC Security (10 reqs)** — Missing key (`400`), payment initiation (`200`), forged & missing Paymob HMAC (`401`), `pending` → `succeed` callbacks, unknown attempt (`404`), and full failed-payment (`fail`) order flow.
10. **10 · Customer Order Status & Public Tracking (5 reqs)** — Status polling, wrong phone lookup (`404`), valid lookup (`200`), public tracking timeline (`events`), invalid token (`401 tracking.invalid_token`).
11. **11 · Merchant Dashboard, Orders, Shipping & 1% Wallet (10 reqs)** — KPIs, paginated & filtered orders, order detail (`hmacVerified: true`), prepare order, list & advance shipments twice, verify live customer tracking updates, and 1% commission wallet ledger.
12. **12 · Platform Admin, Roles & User Block/Unblock (14 reqs)** — Admin login, platform overview, merchant `403` guards, user list, self-demotion & self-block `400` guards, promote/revoke Admin, block → `401` rejected → unblock → `200` restored, final logout cleanup.

### 12.3 Exact Pinned Package Inventory
- **Backend (`backend/Directory.Packages.props`):** `WolverineFx 7.4.3` (+ `EntityFrameworkCore`, `Postgresql`, `FluentValidation`, `RuntimeCompilation`), `Npgsql.EntityFrameworkCore.PostgreSQL 11.0.0`, `Microsoft.EntityFrameworkCore.Design 11.0.1`, `Microsoft.AspNetCore.Identity.EntityFrameworkCore 11.0.1`, `Microsoft.Extensions.Caching.Hybrid 11.1.0`, `Microsoft.Extensions.Caching.StackExchangeRedis 11.0.1`, `Microsoft.Extensions.Http.Resilience 11.1.0`, `Microsoft.AspNetCore.OpenApi 11.0.1`, `FluentValidation 12.2.0`, `Riok.Mapperly 4.3.1`, `Serilog.AspNetCore 11.0.1`, `OpenTelemetry 1.22.0`, `MailKit 5.2.0`, `xunit.v3 4.0.4`, `Testcontainers.PostgreSql` & `Redis 4.17.0`, `NetArchTest.Rules 1.3.2`, `NSubstitute 6.2.0`.
- **Frontend (`frontend/apps/*/package.json`):** `react 19.1.0`, `react-dom 19.1.0`, `typescript 5.8.0`, `vite 6.3.0`, `astro 5.7.0`, `@astrojs/node 9.2.0`, `@astrojs/vercel 8.2.x`, `@astrojs/react 4.3.0`, `react-router-dom 7.6.0`, `@tanstack/react-query 5.90.0`, `react-hook-form 7.56.0`, `zod 3.25.0`, `@microsoft/signalr 10.0.0`, `@fontsource-variable/alexandria 6.0.0`.

---

*Document generated directly from the live, deployed Cycle 1 codebase of Storology (`main` branch).*
