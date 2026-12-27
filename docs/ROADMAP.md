# Storology — Post-Cycle-1 Migration Roadmap (`ROADMAP.md`)

## Strategy: Strangler-Fig Coexistence

`storology-core` (`.NET 11 + React + Astro`) is built as a clean, isolated modular monolith owning the **First End-to-End Business Cycle** (merchant onboarding, store setup, catalog & variants, Paymob card checkout, atomic stock reservation, mock shipping, public tracking, 1% commission wallet ledger, and realtime merchant dashboard).

The legacy `reference/vibe` platform (`Next.js 15 / Supabase`) remains the **system of record** for all out-of-scope domains until they are intentionally migrated in subsequent cycles.

## Planned Migration Cycles

| Cycle | Scope to Migrate / Build on `storology-core` | Notes |
|---|---|---|
| **Cycle 1 (Current)** | Core single-store commerce cycle (Egypt, EGP, Paymob Card Test Mode, Mock Shipping, 1% commission ledger, path-based `/s/{slug}`). | Clean foundation, full automated test suite, production-grade payment & inventory invariants. |
| **Cycle 2: Real Local Payments & Shipping** | Paymob Live Mode, Paymob Mobile Wallets (Vodafone/Orange/Etisalat Cash), COD with risk controls, real Egyptian courier adapters (Bosta, Aramex) behind `IShippingProvider`, merchant wallet top-up & settlement payouts. | Plug directly into existing `IPaymentGateway`, `IShippingProvider`, and `WalletEntry` ledger without changing core order state machines. |
| **Cycle 3: Growth & Merchandising** | Coupons/discounts (atomic usage limits), taxes, custom domains/subdomains alongside `/s/{slug}`, store themes, abandoned-cart recovery, customer accounts, staff RBAC (`staff_viewer` / `staff_editor`). | Extend `Catalog` and `Checkout` feature slices; preserve server-side pricing authority. |
| **Cycle 4: Multi-Currency & Gulf Expansion** | Markets per store (Egypt + KSA/UAE/Kuwait), multi-currency minor-unit pricing, regional payment gateways (Moyasar, Tap, Tabby/Tamara). | Leverage `Money(AmountMinorUnits, Currency)` value object from Cycle 1. |
| **Cycle 5: Multi-Vendor Marketplace & Affiliates** | 2% marketplace commission split, vendor onboarding, sub-order splitting, affiliate attribution links, super-admin console. | Migrate after single-merchant unit economics and operational tooling are proven in production. |

## Data Migration Note (When Decommissioning Legacy Supabase)
- Never replay the 192 legacy Supabase migrations.
- Write idempotent ETL scripts per domain (Merchants → Stores → Products/Variants → Historical Orders/Customers) mapping legacy `stores.settings.billing` balances into opening `WalletEntry` rows in `storology-core`.
- Re-encrypt any migrated payment gateway credentials via ASP.NET Core Data Protection (never carry over plaintext JSONB secrets).
