# Storology First Cycle — Progress Tracker (`PROGRESS.md`)

**Last Updated:** 2026-12-27  
**Payment Status:** `PaymobPaymentGateway` (Intention API, Unified Checkout, 20-field SHA-512 HMAC, Transaction Inquiry) and `FakePaymentGateway` (HMAC-SHA512 signed callbacks) are both implemented and verified. **All 23 backend automated tests pass — including all 8 live PostgreSQL 18 integration tests** against the project-local PostgreSQL cluster (no Docker required). **No live Paymob Test Mode transaction has been executed yet**, so payment remains reported as *"tested with fake gateway & unit HMAC tests only"* until a real Paymob Test Mode checkout succeeds.

---

## Completed & Verified
- [x] **Phase 0 & Phase 1:** `00-AUDIT-REPORT.md`, `00-AUDIT-REPORT.ar.md`, `01-PLAN.md`, `DECISIONS.md`, `ROADMAP.md`.
- [x] **Backend `.NET 11` Solution (0 warnings, 0 errors):**
  - Strict 4-layer Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api` with thin Controllers per `D-13` & `D-16`, `Riok.Mapperly` compile-time mapping per `D-15`, SOLID 1-class-per-file).
  - Project-local PostgreSQL 18.4 database (`localhost:5433`, `.local-pgdata/`, no Docker) with EF Core `InitialCreate` migration (24 `public` tables + 11 `wolverine` tables) + `DemoDataSeeder` (`/s/bayt-elqotn`, `/s/demo-store`).
  - Wolverine 7 Outbox/Inbox (`wolverine` schema), `FakePaymentGateway`, `PaymobPaymentGateway` (Block 7 — zero Domain/Application changes), `MockShippingProvider`, `HybridCache`, SignalR hubs, Background jobs.
  - **Passing Automated Suites (23/23):**
    - `Storology.Domain.Tests` (**10/10**)
    - `Storology.Application.Tests` (**2/2** — Paymob 20-field HMAC-SHA512 + signature-before-dedup)
    - `Storology.Architecture.Tests` (**3/3** — 4-layer Clean Architecture rules)
    - `Storology.Integration.Tests` (**8/8** — live PostgreSQL 18: forged/wrong-amount callbacks, pending-never-blocks-final, failed payment stock release + retry to Delivered/Completed, double verified payment `NeedsRefund`, parallel checkouts for last unit, simultaneous wallet commission debits sequential `BalanceAfterPiasters`, multi-tenant shipping simulator isolation + OTP 5-attempt lockout, outbox rollback + late payment after cancel)
- [x] **Frontend pnpm Workspace (Built & Running Live):**
  - `@storology/ui`, `@storology/api-client`, `apps/dashboard` (`http://localhost:5173`), `apps/storefront` (`http://localhost:4321`, verified `200 OK` on `/s/bayt-elqotn` & `/s/demo-store`, `404` on nonexistent slug), `frontend/e2e` (Playwright).
- [x] **Final Documentation:** `README.md`, `docs/DEMO.md` (with Paymob Test Mode + HTTPS tunnel instructions), `docs/02-DELIVERY-REPORT.ar.md`.

## Remaining Runtime Verification Gates
- [ ] Run Playwright E2E (`frontend/e2e`) against the live local stack.
- [ ] Execute manual live **Paymob Test Mode** 760 EGP demo (`docs/DEMO.md`) with test keys + HTTPS tunnel to close Cycle 1 completely.
