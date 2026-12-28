# Deploying Storology: Railway (Backend + DB + Storage) + Vercel (Frontends)

This guide deploys **Storology** cleanly across:
- **Railway:** `.NET 11` API (`backend/`), Managed **PostgreSQL**, and a persistent **Volume** (`/data`) for product/store image uploads & ASP.NET Core Data Protection keys.
- **Vercel (2 projects from the same GitHub repo):**
  1. **Merchant & Admin Dashboard** (`frontend/apps/dashboard` — React 19 + Vite SPA)
  2. **Landing Page & Customer Storefronts** (`frontend/apps/storefront` — Astro 5 SSR with `@astrojs/vercel`)

---

## Step 1 — Deploy Backend, PostgreSQL & Storage on Railway

1. Create a new **Railway Project** → **Add Service → Database → PostgreSQL**.
2. In the same Railway project, click **Add Service → GitHub Repo** → select your Storology repository.
3. Open the API service **Settings**:
   - **Root Directory:** `backend`
   - Railway automatically detects `backend/railway.json` and `backend/Dockerfile` (with `/health` healthcheck).
4. **Attach Persistent Volume (Storage + Encryption Keys):**
   - Go to the API service → **Volumes → Add Volume**
   - **Mount Path:** `/data`
   - This persists both `/data/uploads` (product & store cover images; seeded images auto-copy on first boot) and `/data/dp-keys` (ASP.NET Core Data Protection keys so encrypted Paymob secrets and tab tokens survive redeploys).
5. **Add Environment Variables** on the Railway API service:

   | Variable | Value |
   | :--- | :--- |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` *(reference from Railway Postgres)* |
   | `STORAGE_PATH` | `/data` |
   | `AUTO_MIGRATE` | `true` |
   | `SEED_DEMO_DATA` | `true` |
   | `ASPNETCORE_ENVIRONMENT` | `Production` *(or `Development` if you want the Fake Payment & Shipping Simulators enabled in the demo)* |
   | `Security__TrackingTokenSecret` | *(generate a strong 48+ char random string)* |
   | `Security__FakeGatewayHmacSecret` | *(generate a strong 48+ char random string)* |
   | `Urls__PublicApiBaseUrl` | `https://<your-api>.up.railway.app` |
   | `Urls__StorefrontBaseUrl` | `https://<your-storefront>.vercel.app` |
   | `Urls__DashboardBaseUrl` | `https://<your-dashboard>.vercel.app` |
   | `ConnectionStrings__Redis` | *(leave empty for single-instance in-memory HybridCache, or link Railway Redis)* |

6. Under **Networking**, click **Generate Domain** to get `https://<your-api>.up.railway.app` and verify `GET https://<your-api>.up.railway.app/health` returns `Healthy`.

---

## Step 2 — Deploy Merchant & Admin Dashboard on Vercel

1. Go to **Vercel → Add New Project** → import your Storology repo.
2. Configure:
   - **Project Name:** `storology-dashboard`
   - **Root Directory:** `frontend/apps/dashboard`
   - *(Install command, build command, output `dist`, and SPA `/* -> /index.html` rewrite are auto-loaded from `frontend/apps/dashboard/vercel.json`.)*
3. Add **Environment Variables**:

   | Variable | Value |
   | :--- | :--- |
   | `VITE_API_BASE_URL` | `https://<your-api>.up.railway.app` |
   | `VITE_STOREFRONT_BASE_URL` | `https://<your-storefront>.vercel.app` |

4. Deploy! You'll get `https://<your-dashboard>.vercel.app`.

---

## Step 3 — Deploy Storefront & Landing Page on Vercel

1. Go to **Vercel → Add New Project** → import the **same** Storology repo again.
2. Configure:
   - **Project Name:** `storology-storefront`
   - **Root Directory:** `frontend/apps/storefront`
   - *(`astro.config.mjs` automatically switches to `@astrojs/vercel` when `VERCEL=1`, while keeping `@astrojs/node` for local dev.)*
3. Add **Environment Variables**:

   | Variable | Value |
   | :--- | :--- |
   | `PUBLIC_API_BASE_URL` | `https://<your-api>.up.railway.app` |
   | `INTERNAL_API_BASE_URL` | `https://<your-api>.up.railway.app` |
   | `PUBLIC_DASHBOARD_BASE_URL` | `https://<your-dashboard>.vercel.app` |

4. Deploy! You'll get `https://<your-storefront>.vercel.app`.

---

## Step 4 — Final Cross-Link & Paymob Test Mode Webhook

1. Go back to **Railway API → Variables** and update:
   - `Urls__PublicApiBaseUrl` = `https://<your-api>.up.railway.app`
   - `Urls__StorefrontBaseUrl` = `https://<your-storefront>.vercel.app`
   - `Urls__DashboardBaseUrl` = `https://<your-dashboard>.vercel.app`
   - *(Optional)* `Urls__ExtraAllowedOrigins` = comma-separated extra preview/custom domains if needed.
2. In your **Paymob Dashboard (Test Mode)**, set the Transaction Processed Callback URL to:
   ```text
   https://<your-api>.up.railway.app/api/webhooks/paymob
   ```
3. Verify your live demo accounts:
   - **Admin:** `admin@storology.test` / `Storology123!` → `https://<your-dashboard>.vercel.app/admin`
   - **Fashion Store:** `mina@baytelqotn.test` / `Storology123!` → `https://<your-storefront>.vercel.app/store/bayt-elqotn`
   - **Pharmacy Store:** `pharmacy@storology.test` / `Storology123!` → `https://<your-storefront>.vercel.app/store/alshifa-pharmacy`
   - **Accessories Store:** `demo@storology.test` / `Storology123!` → `https://<your-storefront>.vercel.app/store/demo-store`
