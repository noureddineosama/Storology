# Storology — First End-to-End Business Cycle (`storology-core`)

Clean, isolated **.NET 11 + React + Astro** modular monolith implementing Storology's First Business Cycle for Egypt (`EGP`, path-based multi-tenancy `/s/{slug}`, 1% commission wallet ledger).

> **Current Payment Verification Status:** Payment pipeline is currently implemented and built against `FakePaymentGateway` (sending real HMAC-SHA512 signed server callbacks through the full verification/dedup/inbox/outbox pipeline). **Real Paymob Test Mode adapter is Block 7 (final block).** Until a real Paymob Test Mode payment succeeds, payment is reported as **"tested with fake gateway only"** and the full cycle is **not yet complete**.

---

## Architecture Overview

- **Backend (`backend/`):** `.NET 11` (C# 15), Clean Architecture (`Common`, `Domain`, `Application`, `Infrastructure`, `Api` with thin ASP.NET Core Controllers), CQRS via **Wolverine 7** (EF Core Transactional Outbox + Durable Inbox in isolated `wolverine` schema), **PostgreSQL**, **FluentValidation**, **SignalR** (`/hubs/merchant`, `/hubs/tracking`), **HybridCache + Redis**, **ASP.NET Core Identity** with cookie auth + 6-digit email OTP (attempt-limited, Mailpit in Dev), **Serilog + OpenTelemetry**.
- **Frontend (`frontend/`):** `pnpm` workspace with `@storology/ui` (extracted RTL tokens & components from `reference/design`), `@storology/api-client`, `apps/storefront` (**Astro SSR** + React islands), and `apps/dashboard` (**React + Vite** SPA).
- **Multi-Tenancy:** Path-based `/s/{slug}` with server-side slug→`StoreId` resolution and two seeded isolated demo stores (`/s/bayt-elqotn` and `/s/demo-store`).

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and start infrastructure services:
   ```powershell
   docker compose up -d
   ```
   Services: PostgreSQL (`5432`), Redis (`6379`), Mailpit SMTP (`1025`) & Web UI (`http://localhost:8025`).

2. Run the `.NET 11` API (auto-applies EF Core migrations and seeds both demo stores in Development):
   ```powershell
   cd backend
   dotnet run --project src/Storology.Api
   ```
   API runs at `http://localhost:5000` (health check: `http://localhost:5000/health`).

3. Run the Frontend apps:
   ```powershell
   cd frontend
   pnpm install
   pnpm dev:storefront   # http://localhost:4321
   pnpm dev:dashboard    # http://localhost:5173
   ```

## Demo Accounts (Seeded in Development)
- **بيت القطن (`/s/bayt-elqotn`):** `mina@baytelqotn.test` / `Storology123!` (wallet seeded with `+100.00 EGP`)
- **متجر ديمو (`/s/demo-store`):** `demo@storology.test` / `Storology123!` (wallet seeded with `+100.00 EGP`)

## Running Tests
```powershell
cd backend
dotnet test --project tests/Storology.Domain.Tests/Storology.Domain.Tests.csproj
dotnet test --project tests/Storology.Architecture.Tests/Storology.Architecture.Tests.csproj
# Requires Docker Desktop running for Testcontainers PostgreSQL:
dotnet test --project tests/Storology.Integration.Tests/Storology.Integration.Tests.csproj
```

## Documentation
- [Phase 0 Audit Report (English)](docs/00-AUDIT-REPORT.md)
- [Phase 0 Audit Report (Arabic)](docs/00-AUDIT-REPORT.ar.md)
- [Phase 1 Build Plan](docs/01-PLAN.md)
- [Architecture & Scope Decisions](docs/DECISIONS.md)
- [Post-Cycle-1 Roadmap](docs/ROADMAP.md)
- [Progress Tracker](docs/PROGRESS.md)
- [Demo Walkthrough](docs/DEMO.md)
