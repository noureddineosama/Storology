# Storology First Cycle — Progress Tracker (`PROGRESS.md`)

**Last Updated:** 2026-12-27  
**Current Phase:** **Approved — Starting Block 1 (Foundation, Domain, DB, Auth, Architecture Tests).**  
**Payment Status Note:** Paymob real Test Mode adapter is scheduled for Block 7 (final block). Until Block 7 passes with a real Paymob test payment, payment is reported as "tested with fake gateway only" and the cycle as not complete.

---

## Completed
- [x] Phase 0 full audit (`docs/00-AUDIT-REPORT.md`, `docs/00-AUDIT-REPORT.ar.md`).
- [x] Phase 1 plan, decisions & roadmap (`docs/01-PLAN.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`), updated with all user review corrections (Paymob moved to Block 7, signature-first state-aware dedup, late/double payment `needs_refund`, D-06 strict order status, per-store wallet lock, authenticated store-scoped simulator, OTP attempt limit).

## In Progress
- [ ] **Block 1 (Hours 1–3):** Git init, `.NET 11` solution scaffold, `Directory.Packages.props`, Docker Compose (`postgres`, `redis`, `mailpit`), Domain entities + state machines, EF Core schema + migrations, Identity + 6-digit OTP email verification (attempt-limited), `Domain.Tests` + `Architecture.Tests`.

## Upcoming
- [ ] **Block 2 (Hours 3–5):** Store setup, Catalog + variants + image upload, encrypted payment settings, Redis `HybridCache`, frontend pnpm workspace (`@storology/ui`, `@storology/api-client`, `dashboard` SPA).
- [ ] **Block 3 (Hours 5–7):** Astro SSR `storefront` (`/s/{slug}/*`), Cart, Checkout with atomic `StockReservation` & `Idempotency-Key`.
- [ ] **Block 4 (Hours 7–9):** `FakePaymentGateway` (HMAC-SHA512 signed server callbacks through full pipeline), retry, reconciliation, Wolverine 7 Outbox/Inbox + late/double payment integration tests.
- [ ] **Block 5 (Hours 9–10):** Mock shipping (`MSH-yyyyMMdd-####`), authenticated store-scoped Dev simulator, phone-verified tracking, Dashboard (`needs_refund` banner), Order detail, Wallet (per-store lock + concurrency test), SignalR live updates, 2 isolated demo stores.
- [ ] **Block 6 (Hours 10–11):** Playwright full-cycle E2E (desktop + `390×844` mobile) with `FakePaymentGateway`.
- [ ] **Block 7 (Hours 11–12, Final):** Real Paymob Test Mode adapter (Intention API, Unified Checkout, HMAC-SHA512, Transaction Inquiry) behind `IPaymentGateway` with zero Domain/Application changes, `docs/DEMO.md`, `README.md`, `docs/02-DELIVERY-REPORT.ar.md`.
