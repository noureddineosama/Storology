# Storology First Cycle — Progress Tracker (`PROGRESS.md`)

**Last Updated:** 2026-12-27  
**Payment Status:** **Implemented & built with `FakePaymentGateway` (HMAC-SHA512 signed server callback pipeline) only. Real Paymob Test Mode is Block 7 (not yet implemented). The cycle is NOT complete until Block 7 passes with a real Paymob test payment.**

---

## Completed & Verified (Built / Unit Tested)
- [x] **Phase 0 & Phase 1:** `00-AUDIT-REPORT.md`, `00-AUDIT-REPORT.ar.md`, `01-PLAN.md`, `DECISIONS.md`, `ROADMAP.md`.
- [x] **Backend `.NET 11` Solution (0 warnings, 0 errors with `TreatWarningsAsErrors=true`):**
  - `Storology.Common`, `Storology.Domain`, `Storology.Application`, `Storology.Infrastructure`, `Storology.Api` (thin ASP.NET Core Controllers per D-13).
  - EF Core PostgreSQL `InitialCreate` migration + `DemoDataSeeder` (2 isolated demo stores: `/s/bayt-elqotn`, `/s/demo-store`).
  - Wolverine 7 EF Core Transactional Outbox/Inbox (`wolverine` schema), `FakePaymentGateway` (HMAC-SHA512 signed callbacks), `MockShippingProvider`, `HybridCache` + Redis, SignalR hubs (`/hubs/merchant`, `/hubs/tracking`), Background jobs (`ReservationExpiryBackgroundService`, `PaymentReconciliationBackgroundService`).
  - **Tested & Passing:** `Storology.Domain.Tests` (**10/10 passed**), `Storology.Architecture.Tests` (**4/4 passed**).
- [x] **Frontend pnpm Workspace (Built cleanly):**
  - `@storology/ui` (RTL tokens & components), `@storology/api-client` (strict TS, zero `any`).
  - `apps/dashboard` (React + Vite SPA — all 9 merchant screens + SignalR live refetch) — `tsc -b && vite build` passed.
  - `apps/storefront` (Astro SSR + React islands — all 7 customer screens + `/s/{slug}` SSR 404 isolation) — `astro build` passed.
  - `frontend/e2e/` Playwright full-cycle test script authored (desktop + `390×844` mobile).

## Blocked / Pending Runtime Execution
- [ ] **Run `Storology.Integration.Tests` (7 Testcontainers PostgreSQL tests):** Written and compiled, blocked because **Docker Desktop daemon is not currently running** (`npipe://./pipe/docker_engine` unavailable).
- [ ] **Run live `docker compose up` + Playwright E2E test** against running API + Storefront + Dashboard + Mailpit.
- [ ] **Block 7 (Final): Real Paymob Test Mode Adapter** (`PaymobPaymentGateway`: Intention API, Unified Checkout, SHA-512 HMAC, Transaction Inquiry) behind `IPaymentGateway` with zero Domain/Application changes, manual live Test Mode demo, and `docs/02-DELIVERY-REPORT.ar.md`.
