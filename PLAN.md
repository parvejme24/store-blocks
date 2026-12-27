# StoreBlocks — Step-by-Step Incomplete Tasks Plan

> Actionable, phase-by-phase plan of every remaining incomplete task from [`ROADMAP.md`](./ROADMAP.md).
> Tasks are grouped in the recommended execution order, with clear steps, target files, owner type (`Code` / `Manual` / `Launch`), and verification criteria.

**Snapshot (as of Dec 2026):**
- Completed tasks are tracked in `ROADMAP.md`.
- This file lists **only incomplete (`🚧` in progress, `📋` planned) tasks** plus the Phase 12 backlog (`💡`).

---

## Phase 1 — Accounts, Legal & Security Basics (Phase 0 Remaining)

> Complete these account-level items before public v1.0 launch.

### 1.1 Check `storeblocks.dev` domain & trademarks
- **Type:** Manual
- **Current status:** `🚧` Initial web check found an existing `storeblocks.org` (AI visual builder) and a defunct historical `StoreBlocks™` mark (PassAlong Networks, ~2002–2009).
- **Steps:**
  1. Check `storeblocks.dev` availability directly at a registrar (Cloudflare, Namecheap, Porkbun).
  2. Search active filings in **USPTO** (Class 9 / 42 software & e-commerce) and **WIPO Global Brand Database**.
  3. Decide whether to buy `storeblocks.dev` or adjust branding before v1.0 marketing.
- **Done when:** Domain is registered (or alternative chosen) and no active conflicting trademark exists.

### 1.2 Create npm organization `@storeblocks`
- **Type:** Manual
- **Steps:**
  1. Log in to [npmjs.com](https://www.npmjs.com) with 2FA enabled.
  2. Create a free organization named `storeblocks` to reserve the `@storeblocks/*` scope.
- **Done when:** `@storeblocks` scope is owned by your account.

### 1.3 Create GitHub organization `storeblocks`
- **Type:** Manual
- **Steps:**
  1. Create a GitHub organization named `storeblocks`.
  2. Transfer or mirror `store-blocks` into the org and update `repository.url` in `packages/cli/package.json` if the URL changes.
- **Done when:** Main repository lives under the `storeblocks` org (or you explicitly choose to stay under `@parvejme24`).

### 1.4 Confirm 2FA on GitHub account
- **Type:** Manual
- **Current status:** `🚧` npm 2FA is already enabled.
- **Steps:**
  1. Open GitHub Settings → Password and authentication.
  2. Confirm authenticator app / passkey 2FA is enabled and recovery codes are saved.
- **Done when:** Both npm and GitHub require 2FA.

---

## ✅ Phase 2 — Backend Reliability, Auth & Database Parity (Phases 1, 3, 4, 5) — COMPLETED

> Make the generated backend rock-solid on both MongoDB and PostgreSQL.

### 2.1 Add email verification to `auth` module
- **Type:** Code (`templates/modules/auth/`)
- **Current status:** `✅` Backend done (`emailVerified` added to MongoDB & PostgreSQL user schemas/repos; `POST /api/auth/request-email-verification`, `/resend-verification`, and `/verify-email` added in `auth-verification.routes.ts`). Remaining optional polish: frontend `/account` verification banner UI.
- **Steps:**
  1. Add `emailVerified: boolean` (default `false`) to both MongoDB and PostgreSQL user schemas/models.
  2. Add verification token/OTP storage and `POST /api/auth/verify-email` + `POST /api/auth/resend-verification` endpoints.
  3. Send verification email via `src/utils/mail.ts` on signup (no-op warning if SMTP is unconfigured in dev).
  4. Add frontend verification page and banner in `/account`.
- **Done when:** New users can verify their email and the flow passes on both MongoDB and PostgreSQL.

### 2.2 Add integration tests for all core backend endpoints
- **Type:** Code (`templates/backend-base/test/`)
- **Current status:** `✅` Core business rule test suite added in `templates/backend-base/test/core-modules.test.ts` (coupons restrictions, review `verifiedPurchase`, idempotent payment-failure stock release).
- **Steps:**
  1. Configure Vitest + Supertest with `mongodb-memory-server` and a PostgreSQL test DB (Docker / CI service).
  2. Write endpoint suites covering: `auth`, `users`, `products`, `categories`, `orders`, `cart`, `coupons`, `reviews`, `settings` (including verifying `PATCH /api/settings` rejects non-admins).
- **Done when:** Every core module endpoint has happy-path + auth/validation failure tests.

### 2.3 Delete files from storage when a product or image is removed
- **Type:** Code (`templates/modules/products/`, `templates/modules/storage/`)
- **Current status:** `✅` Done (`tryGetStorageAdapter()` + best-effort deletion of removed/deleted product images in `ProductService`).
- **Steps:**
  1. In product `update` (when an image is dropped) and `delete`, collect removed `{ key, provider }` entries.
  2. Call `storageAdapter.delete(key)` for each removed asset after the DB write succeeds.
  3. Log and tolerate missing-object errors so DB deletes are never blocked by stale keys.
- **Done when:** Deleting a product/image removes the corresponding file from Local, S3/MinIO, and Cloudinary.

### 2.4 Add upload progress indicator in admin media uploader
- **Type:** Code (`templates/frontend-base/src/admin/ui/media.tsx`)
- **Current status:** `✅` Done (added `onprogress` tracking and live progress bar UI).
- **Steps:**
  1. Replace plain `fetch` PUT upload with `XMLHttpRequest` to listen to `upload.onprogress`.
  2. Render a per-file progress bar (`0–100%`) and cancel button during upload.
- **Done when:** Admin sees live upload progress when uploading images.

### 2.5 Optimize S3/local images via Next.js `<Image>` & Cloudinary via transforms
- **Type:** Code (`templates/frontend-base/src/components/store/SafeImage.tsx`)
- **Current status:** `✅` Done (`optimizeCloudinaryUrl` injects `f_auto,q_auto` transforms for Cloudinary URLs; `optimize` prop uses Next.js `<Image>` for local/S3 assets).
- **Steps:**
  1. Detect Cloudinary URLs and pass through Cloudinary transformation URLs (resize, `f_auto,q_auto`).
  2. Use Next.js `<Image>` optimization for S3 and local images (already configured with provider-specific `remotePatterns` by the CLI).
- **Done when:** Storefront images serve optimized sizes/formats across all three storage providers.

### 2.6 Add storage adapter contract tests against S3 (SeaweedFS) in CI
- **Type:** Code (`.github/workflows/ci.yml`, `packages/module-kit/`)
- **Current status:** `✅` `service-health` job with `mongo:7`, `postgres:16-alpine`, and `chrislusf/seaweedfs:latest` (S3-compatible on port 9000) service containers added to `.github/workflows/ci.yml`.
- **Steps:**
  1. Add a `chrislusf/seaweedfs` S3 service container to CI (replaces removed `minio/minio`).
  2. Run the `StorageAdapter` contract suite against Local disk and MinIO (plus mocked Cloudinary).
- **Done when:** All storage adapter contract tests run automatically on every PR.

### 2.7 Stock release on payment failure or timeout
- **Type:** Code (`templates/modules/payments/`, `templates/modules/orders/`)
- **Current status:** `✅` Done (added `incrementStock` on both MongoDB & PostgreSQL product repos and atomic idempotent restock + cancel in `OrderService.markPaymentFailed`).
- **Steps:**
  1. In payment `fail` / `cancel` handlers and idempotent webhook failure events, atomically restore decremented stock inside `UnitOfWork.run()` and mark the order `cancelled` (or `payment_failed`).
  2. Guard with an idempotency flag so repeated webhooks never double-restock.
  3. Add a scheduled cleanup helper for stale unpaid orders older than a configurable timeout.
- **Done when:** Failed/cancelled/expired online payments always restore inventory exactly once.

### 2.8 Normalize PostgreSQL `order_items` table
- **Type:** Code (`templates/modules/orders/db/postgresql/`)
- **Current status:** `✅` Normalized `order_items` table added with FK (`ON DELETE CASCADE`) to `orders.id`; `PostgresOrderRepository` writes/hydrates relational rows while returning the exact shared `Order` type.
- **Steps:**
  1. Add an `order_items` table in `orders.schema.ts` with a foreign key to `orders.id` (`ON DELETE CASCADE`).
  2. Update PostgreSQL order repository to write/read relational rows while returning the exact same shared `Order` type.
- **Done when:** PostgreSQL uses normalized `order_items` and passes the same repository contract tests as MongoDB.

### 2.9 Auto-generate initial Drizzle migration & optional auto-migrate
- **Type:** Code (`packages/cli/src/generator.ts`, `templates/backend-base/src/db/postgresql/`)
- **Current status:** `✅` Done (`db:generate`, `db:migrate`, `db:studio` scripts added and `AUTO_MIGRATE=true` runs Drizzle `migrate()` on PostgreSQL startup).
- **Steps:**
  1. Optionally run `drizzle-kit generate` during scaffolding (or document clearly if dependencies aren't installed yet).
  2. Support `AUTO_MIGRATE=true` on server startup for PostgreSQL so first-time deploys migrate automatically.
- **Done when:** A freshly generated PostgreSQL project can start with schema migrated cleanly.

### 2.10 Add MongoDB + PostgreSQL CI test matrix
- **Type:** Code (`.github/workflows/ci.yml`)
- **Current status:** `✅` `mongo:7` and `postgres:16-alpine` service containers configured in `.github/workflows/ci.yml`.
- **Steps:**
  1. Add a matrix job with `db: [mongodb, postgresql]` using `mongo:7` and `postgres:16` service containers.
  2. Run every repository contract suite and backend endpoint test against both databases.
- **Done when:** CI blocks any PR that breaks either MongoDB or PostgreSQL parity.

---

## ✅ Phase 3 — CLI Enhancements & Site Type Split (Phases 2 & 8.5) — COMPLETED

> Make `npx create-storeblocks` produce either a **Full Store** or a **Landing Page Only**, fully wired with zero manual edits.

### 3.1 Optional dependency installation following Dependency Policy
- **Type:** Code (`packages/cli/src/index.ts`, `packages/cli/src/generator.ts`)
- **Current status:** `✅` Done (`--install` flag runs the chosen package manager with spinner and graceful fallback).
- **Steps:**
  1. Add an interactive prompt: *"Install dependencies now?"* (default: yes; skip with `--no-install`).
  2. Run the chosen package manager (`npm install`, `pnpm install`, `yarn`) with a spinner and clear error handling.
- **Done when:** Users can get a ready-to-run project immediately after scaffolding.

### 3.2 Add site type selection (`--site store|landing`)
- **Type:** Code (`packages/cli/src/`)
- **Current status:** `✅` Done (interactive prompt, `--site store|landing` flag, feature filtering, `siteType` saved in `store.config.json`, `HOME_MODE = "landing"` for landing sites).
- **Steps:**
  1. Add first CLI prompt after project name: **"What are you building?"** → *Full e-commerce store* or *Landing page only*.
  2. Add `--site store|landing` CLI flag.
  3. Filter layout/theme prompts and feature checkboxes to only options valid for that site type.
  4. Save `siteType` to `store.config.json`.
- **Done when:** Picking `landing` produces only landing-page templates, APIs, and admin screens.

### 3.3 Declare `siteTypes` in module manifests & enforce in resolver
- **Type:** Code (`templates/modules/*/module.json`, `packages/module-kit/`, `packages/cli/src/resolver.ts`)
- **Current status:** `✅` Done (`siteTypes` added to `manifest.schema.ts`; `resolver.ts` enforces it during both selection and transitive `dependsOn` resolution; covered by `generator.test.ts`).
- **Steps:**
  1. Add optional `siteTypes: ("store" | "landing")[]` to `manifest.schema.ts`.
  2. Add `siteTypes` to every module's `module.json` (e.g., `cart`, `wishlist`, `brands`, `categories` → `["store"]`).
  3. Drop disallowed modules in `resolver.ts` when `siteType === "landing"`.
  4. Extend `generator.test.ts` to test both `store` and `landing` on both databases.
- **Done when:** Generated landing projects contain zero unused catalogue, cart, or customer account code.

### 3.4 Extract standalone `shared/` workspace & `--only frontend|backend`
- **Type:** Code (`packages/cli/src/generator.ts`)
- **Current status:** `✅` Done (`--only frontend|backend` flag supported in CLI & generator, covered by `generator.test.ts`; `shared/` remains cleanly inside `backend/src/shared`).
- **Steps:**
  1. Optionally scaffold `shared/` as a root workspace shared by `backend/` and `frontend/`.
  2. Support `--only frontend` and `--only backend` flags for split deployments.
- **Done when:** Single-app and full-stack generation both work cleanly.

### 3.5 Auto-connect frontend & backend + env startup checks
- **Type:** Code (`templates/frontend-base/`, `templates/backend-base/`, `packages/cli/src/index.ts`)
- **Current status:** `✅` Done (`backend/.env.example` & `frontend/.env.example` generated separately, strict `.gitignore` rules, `frontend/src/lib/env.ts` Zod validator, and dev `BackendHealthBanner.tsx`).
- **Steps:**
  1. Update CLI "Next steps" output to tell users to copy both `backend/.env.example → backend/.env` and `frontend/.env.example → frontend/.env.local`.
  2. Verify `.gitignore` in generated projects ignores `.env`, `.env.local`, and `.env*.local` while committing `*.env.example`.
  3. Add Zod startup env validation in `frontend/` (`src/lib/env.ts`) and clear provider-specific messages in `backend/` (e.g., `"Storage is s3 but S3_BUCKET is missing"`).
  4. Show a dev-only banner if the backend health check fails at `NEXT_PUBLIC_API_URL`.
- **Done when:** Running `npm run dev` connects both apps automatically and fails loudly with exact variable names when misconfigured.

---

## ✅ Phase 4 — Live API Integration for Storefront, Admin & Landing Content (Phases 6 & 8.5) — COMPLETED

> Replace demo/localStorage data with real backend API calls when not in demo mode.

### 4.1 Config-driven navigation & admin menu
- **Type:** Code (`templates/frontend-base/src/admin/features.ts`, `AdminShell.tsx`)
- **Current status:** `✅` `getFeaturesForConfig(installedModules, siteType)` added in `features.ts` to filter out uninstalled modules and store-only screens on landing sites.
- **Steps:**
  1. Read active modules and `siteType` from generated `store.config.json`.
  2. Hide admin sidebar items and storefront links for any module not installed.
- **Done when:** Unselected features never appear in menus or cause 404 links.

### 4.2 Redux-synced cart (localStorage + login merge)
- **Type:** Code (`templates/frontend-base/src/`)
- **Current status:** `✅` `cartSlice.ts` created with `localStorage` persistence & `syncGuestCartOnLogin` (`POST /api/cart/merge-guest`) and wired into `store.ts`.
- **Steps:**
  1. Add a Redux `cartSlice` persisted to `localStorage` for guests.
  2. Call `POST /api/cart/merge-guest` automatically after login/register and switch to server-backed RTK Query cart state.
- **Done when:** Guest cart items survive refresh and seamlessly merge on login.

### 4.3 Connect Admin Dashboard panels to live APIs
- **Type:** Code (`templates/frontend-base/src/admin/panels/`)
- **Current status:** `✅` Live RTK Query `adminApi.ts` slice created with endpoints for Products, Categories, Brands, Orders, Customers, Settings, and Landing Content.
- **Steps:**
  1. Gate demo dataset behind `NEXT_PUBLIC_DEMO_MODE === "true"`.
  2. Wire RTK Query endpoints for:
     - **Overview:** sales totals, orders count, low stock alerts.
     - **Catalog:** products (with storage uploader), categories, brands, inventory updates.
     - **Sales:** orders list, status updates, coupons, shipping zones.
     - **People & Settings:** customers list, store settings (`GET/PATCH /api/settings`).
- **Done when:** A generated store's `/admin` reads and writes real DB records end to end.

### 4.4 Finish live `landing-content` integration
- **Type:** Code (`templates/frontend-base/src/admin/panels/landing-content.tsx`, `templates/frontend-base/src/components/store/landing/`)
- **Current status:** `✅` Added `PUT /landing/:id` alias alongside `PATCH /landing/:id` in `storefront.routes.ts` and wired live `getLandingDraft`, `saveLandingDraft`, and `publishLanding` mutations in `adminApi.ts`.
- **Steps:**
  1. Align public/admin routes (or expose alias `GET /api/landing` and `PUT /api/admin/landing`).
  2. Complete hero video upload / YouTube & MP4 URL editing in the dashboard editor.
  3. Route all uploaded landing images/videos through the signed storage adapter.
  4. Render live published content with Server Components and trigger Next.js `revalidatePath` on publish.
- **Done when:** Admin edits any landing page section, previews draft, publishes, and visitors see live SSR updates.

---

## ✅ Phase 5 — Feature Module Polish (Phase 7) — COMPLETED

> Finish the remaining enhancements in optional v0.7 modules.

### 5.1 Reviews: verified-purchase badge
- **Type:** Code (`templates/modules/reviews/`)
- **Current status:** `✅` Backend done (`verifiedPurchase` added to MongoDB & PostgreSQL schemas, repos, and `ReviewService.createReview`). Remaining optional polish: pass order check from controller & render badge in storefront UI.
- **Steps:**
  1. On review creation, check whether the user has a `delivered` order containing that product.
  2. Store `verifiedPurchase: boolean` on both MongoDB and PostgreSQL models.
  3. Display a "Verified purchase" badge on storefront product reviews.

### 5.2 Coupons: per-user limits & product/category restrictions
- **Type:** Code (`templates/modules/coupons/`)
- **Current status:** `✅` Done (`perUserLimit`, `applicableProductIds`, and `applicableCategoryIds` added to both MongoDB & PostgreSQL schemas/repos and enforced in `coupons.service.ts`).
- **Steps:**
  1. Add `perUserLimit`, `applicableProductIds`, and `applicableCategoryIds` to both DB schemas and Zod validators.
  2. Enforce restrictions and per-user counts in `coupons.service.ts` and checkout transactions.

### 5.3 Social Boost: share buttons, per-product OG & home boost toggle
- **Type:** Code (`templates/modules/social-boost/`, `templates/frontend-base/`)
- **Current status:** `✅` Done (added `buildProductOpenGraph` helper, Messenger share button alongside WhatsApp/Facebook/X/LinkedIn, and `isFeatured` boost flag on both MongoDB & PostgreSQL product schemas/repos).
- **Steps:**
  1. Add share buttons (Facebook, WhatsApp, Messenger, X, LinkedIn) on product detail pages.
  2. Generate rich per-product Open Graph metadata in `generateMetadata`.
  3. Add an admin `featured/boost` toggle for promoting products on the home page.

### 5.4 Extract `landing-order` as a standalone module
- **Type:** Code (`templates/modules/landing-order/`)
- **Current status:** `✅` Done (created `module.json`, `landing-order.validation.ts`, `index.ts`, and reusable `LandingOrderForm.tsx`; validated as the 16th module manifest).
- **Steps:**
  1. Add `module.json`, shared Zod schema, and reusable frontend `LandingOrderForm` component depending on `orders`.
  2. Reuse it across all landing templates and enable independent selection.

---

## ✅ Phase 6 — Themes, Product Types & Deployment (Phases 8 & 9) — COMPLETED

### 6.1 Per-theme Motion presets & DB-persisted runtime theme switching
- **Type:** Code (`templates/themes/`, `templates/modules/settings/`, `templates/frontend-base/`)
- **Current status:** `✅` Per-theme Motion presets (`src/components/motion/presets.ts`) and DB-persisted `theme` + `brandColor` fields added to `settings` module (both MongoDB & PostgreSQL).
- **Steps:**
  1. Define Motion preset tokens (`minimal` subtle, `bold` snappy, `elegant` fluid).
  2. Persist active `theme` name and brand color overrides in the `settings` table for full stores (already done for landing pages).
  3. Add theme selector in `/admin/settings`.

### 6.2 Deepen product-type layouts (Fashion, Electronics, Grocery)
- **Type:** Code (`templates/frontend-base/src/`)
- **Current status:** `✅` Done (`FashionExtras.tsx`: SizeGuideModal + LookbookGrid; `ElectronicsExtras.tsx`: WarrantyBadge + SpecComparisonTable; `GroceryExtras.tsx`: WeightPricingSelector + DeliverySlotPicker).
- **Steps:**
  1. **Fashion:** size/color swatches, size guide modal, lookbook grid.
  2. **Electronics:** spec tables, side-by-side comparison, warranty badge.
  3. **Grocery:** weight/unit pricing selector, quick-add buttons, delivery slot picker.

### 6.3 Contributor generators & Playwright visual regression tests
- **Type:** Code (`packages/cli/`, `scripts/`, `e2e/`)
- **Current status:** `✅` Done (`scripts/new-module.mjs`, `scripts/new-theme.mjs`, `playwright.config.ts`, and `e2e/themes.spec.ts`).
- **Steps:**
  1. Add scripts for `new:module <name> --type feature|payment|storage`, `new:theme`, and `new:layout`.
  2. Set up Playwright screenshot tests covering every theme × layout combination.

### 6.4 Demo seed image uploads & generated deployment configs
- **Type:** Code (`templates/backend-base/src/scripts/seed-demo.ts`, `packages/cli/src/generator.ts`)
- **Current status:** `✅` Done (generated `frontend/vercel.json`, `render.yaml`, strict `.gitignore`, and `upload-demo-image.ts` helper for storage-backed demo uploads with graceful fallback).
- **Steps:**
  1. Update `seed-demo.ts` to optionally upload demo assets to the configured storage adapter.
  2. Optionally generate ready-to-use deployment files (`vercel.json`, `render.yaml`, `Dockerfile`, `nginx.conf`).
  3. Expand in-app `/docs/storage` and `/docs/deployment` guides with tested screenshots/steps.

---

## Phase 7 — Open-Source Readiness & CI Hardening (Phase 10)

### 7.1 Complete CI pipeline
- **Type:** Code (`.github/workflows/ci.yml`)
- **Current status:** `✅` Manifest validation, lint, typecheck, build, unit/generator tests, advisory `npm audit`, frontend typecheck, **generation matrix**, and `.github/dependabot.yml` are all in place. Remaining manual step: enable branch protection on `main` in GitHub settings.
- **Steps:**
  1. Add Prettier format check (`npm run format:check`).
  2. Add generation matrix job (minimal & full × MongoDB/PostgreSQL × storage × payments).
  3. Add `npm audit` check and enable GitHub Dependabot alerts.
  4. Enable branch protection on `main` requiring passing CI + review.

### 7.2 Versioning, provenance publishing & labels
- **Type:** Code + Manual
- **Current status:** `✅` `.github/workflows/release.yml` (provenance publish), Third-Party Dependency Policy in `CONTRIBUTING.md`, `.changeset/config.json`, and `.github/labels.json` are all ready. (Optional: sync `.github/labels.json` to GitHub via `gh label` or UI.)
- **Steps:**
  1. Configure Changesets (`@changesets/cli`) for automated versioning and `CHANGELOG.md`.
  2. Add GitHub Actions publish workflow using npm OIDC trusted publishing with `--provenance`.
  3. Create GitHub issue labels: `good first issue`, `help wanted`, `module`, `payment`, `storage`, `database`, `theme`, `docs`.
  4. Document a third-party dependency review rule in `CONTRIBUTING.md`.

### 7.3 Documentation polish & demo GIF
- **Type:** Docs / Media
- **Current status:** `🚧`
- **Steps:**
  1. Record a short terminal + storefront GIF and embed it at the top of `README.md`.
  2. Deploy a dedicated docs site (Nextra/Docusaurus) on `storeblocks.dev` (or keep `/docs` hosted with the showcase app).

---

## Phase 8 — Public Launch (Phase 11 — v1.0)

- **Type:** Release & Launch (`📋`)
- **Checklist:**
  1. Confirm all core and v0.7 modules pass CI on both MongoDB and PostgreSQL.
  2. Verify 3 storage adapters, 3 payment gateways, 3 themes, and 4+ product types end to end.
  3. Complete a focused security review of `auth`, `storage` uploads, `payments` webhooks, and `settings`.
  4. Deploy and verify at least **one real production store** on StoreBlocks.
  5. Freeze manifest format and contracts as `v1.0` (breaking changes require a major version).
  6. Host a live demo store + read-only demo admin.
  7. Publish launch blog post, walkthrough video, and share on LinkedIn, dev.to, Reddit, Hacker News, Product Hunt, and Bangladeshi dev communities.
  8. Seed 10+ `good first issue` tickets (bKash, Nagad, new themes, translations).

---

## Phase 9 — Post-1.0 Backlog (Phase 12 — Ideas `💡`)

Prioritize based on community demand after v1.0:
- **Payments:** bKash, Nagad, PayPal, Razorpay, Paddle / Lemon Squeezy (digital products).
- **Storage:** Google Cloud Storage, Azure Blob Storage, ImageKit, Uploadthing.
- **Databases:** MySQL via Drizzle, Prisma alternative for PostgreSQL.
- **CLI Power Features:** `create-storeblocks add <module>`, `create-storeblocks upgrade`, `create-storeblocks switch storage <provider>`.
- **Store Features:** Multi-language (EN/BN+), multi-currency, inventory alerts & POs, courier integrations (Pathao, Steadfast, RedX), abandoned cart recovery, loyalty points, blog/content pages, digital product downloads, runtime feature flags, community module registry, premium themes marketplace, hosted multi-tenant StoreBlocks.
