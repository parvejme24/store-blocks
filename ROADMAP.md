# StoreBlocks Roadmap

> Scaffold a production-ready, full-stack e-commerce store in minutes. Choose your features, database, storage, and payment gateways. Add your `.env` and deploy. No code changes required.

```bash
npx create-storeblocks my-shop
```

This document describes where StoreBlocks is going, in what order, and how you can help. It is a living document: phases may shift as we learn from users and contributors. Have an idea? Open a **Roadmap proposal** issue.

---

## Table of Contents

- [Vision](#vision)
- [Guiding Principles](#guiding-principles)
- [Non-Goals](#non-goals)
- [Setup Choices](#setup-choices)
- [Architecture at a Glance](#architecture-at-a-glance)
- [Tech Stack](#tech-stack)
- [Status Legend](#status-legend)
- [Completed Work Log](#completed-work-log)
- [Phase 0 — Foundation](#phase-0--foundation)
- [Phase 1 — Modular Backend Core (v0.1)](#phase-1--modular-backend-core-v01)
- [Phase 2 — CLI MVP (v0.2)](#phase-2--cli-mvp-v02)
- [Phase 3 — Media Storage (v0.3)](#phase-3--media-storage-v03)
- [Phase 4 — Cart, Checkout and Payments (v0.4)](#phase-4--cart-checkout-and-payments-v04)
- [Phase 5 — PostgreSQL + Drizzle (v0.5)](#phase-5--postgresql--drizzle-v05)
- [Phase 6 — Storefront and Admin Dashboard (v0.6)](#phase-6--storefront-and-admin-dashboard-v06)
- [Phase 7 — Feature Modules (v0.7)](#phase-7--feature-modules-v07)
- [Phase 8 — Themes and Product Types (v0.8)](#phase-8--themes-and-product-types-v08)
- [Phase 8.5 — Site Type, Auto-Connect and Env Files (v0.8.5)](#phase-85--site-type-auto-connect-and-env-files-v085)
- [Phase 9 — Zero-Code Setup and Deployment (v0.9)](#phase-9--zero-code-setup-and-deployment-v09)
- [Phase 10 — Open-Source Readiness (v0.10)](#phase-10--open-source-readiness-v010)
- [Phase 11 — Public Launch (v1.0)](#phase-11--public-launch-v10)
- [Phase 12 — Beyond 1.0](#phase-12--beyond-10)
- [Module Catalog](#module-catalog)
- [Dependency Policy](#dependency-policy)
- [Security Commitments](#security-commitments)
- [Success Metrics](#success-metrics)
- [Risks and Mitigations](#risks-and-mitigations)
- [How to Contribute to the Roadmap](#how-to-contribute-to-the-roadmap)

---

## Vision

Every small business that sells online needs the same foundation: authentication, products, categories, cart, checkout, orders, and payments. Developers and agencies rebuild this foundation for every client.

StoreBlocks ends that repetition. A single command generates a complete store (backend API, storefront, and admin dashboard). The person setting it up chooses the features, the database, the media storage, and the payment gateways. **Only the code for those choices is generated and only the packages they need are installed.** They fill in environment variables and deploy.

**Who it is for**

- Freelancers and agencies delivering e-commerce sites and product landing pages to clients
- Small businesses with a developer who wants a fast, clean starting point
- Developers learning how a real, modular e-commerce system is structured

---

## Guiding Principles

1. **Zero code edits for the end user.** Every customization happens through CLI prompts, `.env`, `store.config.json`, or the admin dashboard.
2. **Choose your stack, get only that code.** Every choice (feature, database, storage, payment) maps to code variants. The CLI copies the selected variant and installs only its packages. A MongoDB project contains no Drizzle code; a Cloudinary project contains no S3 SDK.
3. **One module = one folder.** A feature is added by including its folder and removed by leaving it out. Nothing else changes.
4. **Contracts over coupling.** Services talk to repository interfaces, never to a database directly. Modules talk to storage and payment interfaces, never to a vendor SDK directly.
5. **Fail loudly and clearly.** Missing configuration produces a human-readable error at startup, never a mysterious crash.
6. **Safe by default.** Payment, auth, upload, and dependency handling favor security over convenience.
7. **Local-market first, global-ready.** First-class support for Bangladeshi payments and shipping, with international gateways alongside.
8. **Contributor-friendly.** Typed contracts, manifests, generators, and tests let anyone add a module or variant without understanding the whole codebase.

---

## Non-Goals

To stay focused, StoreBlocks will **not** (at least before 1.0):

- Become a hosted SaaS store builder (that may come later as a separate product)
- Provide a drag-and-drop visual page builder
- Support marketplace / multi-vendor stores
- Replace full platforms such as Shopify or WooCommerce for large catalogs and complex B2B pricing
- Support databases other than MongoDB and PostgreSQL

---

## Setup Choices

What the CLI asks, and what each answer installs:

| Choice | Options | What gets installed |
|---|---|---|
| Site type | **Full store** · **Landing page only** | Full store → every e-commerce API and the full admin dashboard · Landing page → only the landing APIs and a landing-focused admin (see [Phase 8.5](#phase-85--site-type-auto-connect-and-env-files-v085)) |
| Features | auth, products, categories, brands, reviews, cart, coupons, social boost, wishlist, notifications, landing order form, ... | Only the selected modules (plus anything they depend on) |
| Database | **MongoDB** · **PostgreSQL** | MongoDB → Mongoose repositories · PostgreSQL → Drizzle schemas, repositories, and initial migration |
| Media storage | **Cloudinary** · **AWS S3** · **S3-compatible** (Cloudflare R2, DigitalOcean Spaces, Backblaze B2, MinIO) · **Local disk** | Only the selected storage adapter and its SDK |
| Payment methods | **Cash on Delivery** · **SSLCommerz** · **Stripe** (more later) | Only the selected gateway adapters |
| Product type | Fashion · Electronics · Grocery · Single-product landing | Matching storefront layout and product fields |
| Theme | Minimal · Bold · Elegant | Matching design tokens |
| Package manager | npm · pnpm · yarn | Install commands and lockfile for that manager |

The answers are saved in `store.config.json`. The backend and the frontend each get their own `.env.example` that lists only the variables those choices need.

Non-interactive mode for CI and power users:

```bash
npx create-storeblocks my-shop \
  --features auth,products,categories,cart,coupons \
  --db postgresql --storage s3 --payments cod,sslcommerz \
  --layout fashion --theme minimal --yes
```

---

## Architecture at a Glance

### Generator repository

```
create-storeblocks/                     pnpm workspaces + Turborepo
├── packages/
│   ├── cli/                            npx create-storeblocks
│   └── module-kit/                     manifest schema, contracts, test helpers
├── templates/
│   ├── backend-base/                   Express + TS shell, errors, env validation
│   │   └── db/{mongodb,postgresql}/    connection, UnitOfWork, drizzle.config.ts
│   ├── frontend-base/                  Next.js shell, Redux store, RTK Query baseApi
│   ├── shared-base/                    Zod schemas and types shared by both apps
│   ├── modules/
│   │   ├── products/
│   │   │   ├── module.json
│   │   │   ├── backend/
│   │   │   │   ├── products.routes.ts
│   │   │   │   ├── products.controller.ts
│   │   │   │   ├── products.service.ts
│   │   │   │   ├── products.repository.ts        interface
│   │   │   │   └── db/
│   │   │   │       ├── mongodb/                  Mongoose model + repository
│   │   │   │       └── postgresql/               Drizzle schema + repository
│   │   │   ├── frontend/                         pages, components, API slice
│   │   │   └── shared/                           Zod schemas, types
│   │   ├── storage/
│   │   │   ├── core/                             StorageAdapter interface
│   │   │   ├── cloudinary/
│   │   │   ├── s3/                               AWS S3 and all S3-compatible services
│   │   │   └── local/
│   │   ├── payments/
│   │   │   ├── core/                             PaymentAdapter interface
│   │   │   ├── cod/
│   │   │   ├── sslcommerz/
│   │   │   └── stripe/
│   │   └── ...                                   auth, cart, orders, coupons, ...
│   ├── themes/                         design tokens (CSS variables)
│   └── layouts/                        fashion, electronics, grocery, landing
└── docs/                               documentation site
```

### Generated project

```
my-shop/
├── backend/            Express API (only selected modules and variants)
├── frontend/           Next.js storefront + /admin dashboard
├── shared/             Zod schemas and types used by both
├── store.config.json   every setup choice
├── .env.example        only the variables those choices need
├── docker-compose.yml
└── package.json        workspaces; `npm run dev` starts both apps
```

### Layers inside a backend module

```
Route → Controller → Service → Repository (interface) → Mongoose | Drizzle
```

Routes, controllers, services, and the whole frontend are identical for both databases. Only the repository implementation differs, and only one is copied into a generated project.

### Module manifest with variants

A module declares variants for any setup choice. The CLI copies the matching variant folder and merges its dependencies and env variables.

```json
{
  "name": "products",
  "label": "Products",
  "type": "core",
  "dependsOn": [],
  "uses": ["storage"],
  "variants": {
    "db": {
      "mongodb": {
        "path": "backend/db/mongodb",
        "dependencies": { "mongoose": "^8" }
      },
      "postgresql": {
        "path": "backend/db/postgresql",
        "dependencies": { "drizzle-orm": "~0.x", "pg": "^8" },
        "devDependencies": { "drizzle-kit": "~0.x", "@types/pg": "^8" }
      }
    }
  },
  "backend": { "route": "/api/products" },
  "frontend": { "adminMenu": "Products", "apiSlice": "productsApi" }
}
```

Adapter modules (storage, payments) are variants of a single choice:

```json
{
  "name": "storage-s3",
  "type": "storage",
  "dependencies": {
    "@aws-sdk/client-s3": "^3",
    "@aws-sdk/s3-request-presigner": "^3"
  },
  "env": ["S3_BUCKET", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_ENDPOINT", "S3_PUBLIC_URL"]
}
```

### Contracts

| Contract | Methods | Implementations |
|---|---|---|
| Repository (per module) | `findMany`, `findById`, `create`, `update`, `delete`, ... | Mongoose, Drizzle |
| `UnitOfWork` | `run(fn)` for transactions | `session.withTransaction()`, `db.transaction()` |
| `StorageAdapter` | `getUploadUrl`, `delete`, `getPublicUrl` | Cloudinary, S3, Local |
| `PaymentAdapter` | `initiate`, `verify`, `handleWebhook` | COD, SSLCommerz, Stripe |

---

## Tech Stack

### Generator

| Purpose | Tool |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| CLI prompts | `@clack/prompts` |
| File and process handling | `fs-extra`, `execa` |
| CLI build | `tsup` |
| Versioning and changelog | Changesets |
| CI/CD | GitHub Actions |

### Generated backend

| Purpose | Tool |
|---|---|
| Runtime and language | Node.js LTS + TypeScript |
| Framework | Express 5 |
| Database (user's choice) | MongoDB + **Mongoose** · PostgreSQL + **Drizzle ORM** |
| Validation and env checks | Zod |
| Auth | JWT (access + refresh) in httpOnly cookies, bcrypt |
| Security | helmet, cors, express-rate-limit |
| Logging | Pino |
| Media storage (user's choice) | Cloudinary · AWS S3 · S3-compatible · Local disk |
| Email | Nodemailer (SMTP) |
| Testing | Vitest, Supertest, mongodb-memory-server, PostgreSQL service container |

### Generated frontend

| Purpose | Tool |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Icons | lucide-react |
| Animation | Motion (formerly Framer Motion), imported from `motion/react` |
| Client state | Redux Toolkit (cart, UI state) |
| Server data | RTK Query (cart, checkout, account, admin) |
| SEO-critical pages | Server Components with direct fetch (home, product listing, product detail) |
| Forms | React Hook Form + Zod |
| E2E testing | Playwright |

---

## Status Legend

| Symbol | Meaning |
|---|---|
| ✅ | Done |
| 🚧 | In progress |
| 📋 | Planned |
| 💡 | Idea / under discussion |

---

## Completed Work Log

A detailed record of everything marked ✅ (and the finished parts of 🚧 items) in the phases below, grouped by area, with the files and endpoints that implement it. Use it to review and verify the work. Paths are relative to the repository root; module paths are under `templates/modules/`.

### 1. Repository and tooling

| Done | Details | Where |
|---|---|---|
| Monorepo | npm workspaces + Turborepo, shared `tsconfig.base.json`, EditorConfig | `package.json`, `turbo.json`, `tsconfig.base.json` |
| Project docs | MIT `LICENSE`, `README.md`, `ROADMAP.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant), `SECURITY.md` (private reporting) | repository root |
| Architecture docs | Architecture, module manifest, contracts, conventions | `docs/architecture.md`, `docs/module-manifest.md`, `docs/contracts.md`, `docs/conventions.md` |
| ADRs | 0001 TypeScript everywhere · 0002 Mongoose and Drizzle · 0003 storage adapters (signed direct uploads) · 0004 frontend data strategy | `docs/adr/` |
| GitHub templates | Issue templates (bug, feature, new module, roadmap proposal) and PR checklist | `.github/` |

### 2. module-kit (shared tooling)

- **Contracts:** `Repository`, `UnitOfWork`, `StorageAdapter`, `PaymentAdapter`, module contract (`packages/module-kit/src/contracts/`). Payment contract includes a notify URL and a method hint.
- **Manifest schema:** Zod schema for `module.json` plus `npm run validate:manifests` (`manifest.schema.ts`, `validate-manifests.ts`).
- **Reusable contract test suites:** `repository.contract.ts`, `storage.contract.ts`, `payment.contract.ts` (`packages/module-kit/src/tests/`). Each runs against any implementation.

### 3. Backend base (`templates/backend-base/`)

- **Express 5 shell** (`src/app.ts`, `src/server.ts`): helmet, CORS, rate limiting, compression, `GET /api/health`.
- **Errors and responses:** central error handler, not-found handler, consistent response shape (`src/middlewares/`, `src/shared/errors.ts`).
- **Validation:** `validate()` middleware using shared Zod schemas (`src/middlewares/validate.ts`).
- **Env:** Zod validation at startup, including `API_URL` (`src/config/env.ts`).
- **Logging:** Pino; bootstrap errors logged with Pino's `err` key (`src/utils/logger.ts`).
- **Module loader:** mounts every installed module's `{ basePath, router }` through the generated module registry.
- **Databases:**
  - MongoDB: connection with retry and graceful shutdown, `UnitOfWork` using `session.withTransaction()` (`src/db/mongodb/`).
  - PostgreSQL: `pg` pool, Drizzle client, graceful shutdown, `UnitOfWork` using `db.transaction()`, `drizzle.config.ts` that discovers every `*.schema.ts` (`src/db/postgresql/`).
- **Shared types** (`src/shared/`): entity Zod schemas, `Paginated<T>`, query DTOs, API error shape, money schemas, storage and payment contracts. IDs are always `string`.
- **Mail:** SMTP helper (Nodemailer) used by password recovery (`src/utils/mail.ts`).
- **Seed scripts:** `seed-admin.ts` (admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`) and `seed-demo.ts` (demo catalogue) in `src/scripts/`.
- **Tests:** `test/storefront.test.ts` covers landing content drafts, publishing, and stale-write rejection.
- **README** listing the storefront and landing endpoints.

### 4. Backend modules

Every module below follows route → controller → service → repository interface, and has **both** a MongoDB (`db/mongodb/`) and a PostgreSQL (`db/postgresql/`) repository unless noted.

| Module | Base path | Endpoints | Notes |
|---|---|---|---|
| auth | `/api/auth` | `POST /register`, `/login`, `/refresh`, `/logout`, `GET /me`, `POST /forgot-password`, `/verify-otp`, `/reset-password` | JWT access + refresh in httpOnly cookies, bcrypt. Password recovery by emailed OTP has its own repository (both databases). Email verification is not done yet. |
| users | `/api/users` | `GET/PATCH /profile`; admin: list, get, update, delete users | Roles: customer, admin. Addresses on the profile. |
| products | `/api/products` | `GET /`, `/slug/:slug`, `/:id`; admin `POST`, `PATCH /:id`, `DELETE /:id` | Images, size / colour variants, SKU, stock, slug, search, filter, sort, pagination. |
| categories | `/api/categories` | `GET /`, `/slug/:slug`, `/:id`; admin create, update, delete | Nested (parent / child) categories. |
| brands | `/api/brands` | `GET /`, `/slug/:slug`, `/:id`; admin create, update, delete | Brand pages and brand filter. |
| orders | `/api/orders` | `GET /track`, `/mine`; `POST /checkout`; admin `GET /`, `/:id`, `PATCH /:id/status` | Status flow pending → confirmed → processing → shipped → delivered / cancelled / returned. Checkout creates the order, decrements stock and uses the coupon in one `UnitOfWork` transaction. Totals are computed on the server. |
| cart | `/api/cart` | `GET /`, `/products`; `POST /items`, `PATCH /items`, `DELETE /`; `POST /merge`, `/merge-guest` | Guest cart merged into the user cart on login. |
| wishlist | `/api/wishlist` | `GET /`, `/products`; `POST /toggle`, `/merge`; `DELETE /` | Save for later; guest wishlist merged on login. |
| coupons | `/api/coupons` | `POST /apply`; admin CRUD | Percentage / fixed, minimum order, expiry, total usage limit. |
| shipping | `/api/shipping` | `GET /zones`, `POST /calculate`; admin zone create, update, delete | Flat rate, inside / outside Dhaka, free-shipping threshold. |
| reviews | `/api/reviews` | `GET /`, `/:id`, `POST /`; admin `PATCH /:id/approve`, `DELETE /:id` | Hidden until approved by an admin (moderation queue). |
| settings | `/api/settings` | `GET /`, `PATCH /` | Store name, logo, contact, social links, currency, stored in the database. `PATCH /` is guarded by `requireAdmin` (`settings.routes.ts`). |
| storefront | `/api/storefront` | `POST /contact`, `/newsletter`; `GET /landing/:id`, `/landing/:id/draft`; admin `PATCH /landing/:id`, `POST /landing/:id/publish` | Landing content with draft and published versions and stale-write protection. PostgreSQL uses a `landing_pages` table. The landing content schema is shared with the frontend. |
| storage | `/api/storage` | `POST /sign`, `DELETE /*key` | Admin-only signed direct uploads; type (jpg, png, webp, svg) and size checked before signing; stores `{ key, provider, alt }`. No database repository. |
| payments | `/api/payments` | `GET /methods`; `POST /:gateway/success`, `/fail`, `/cancel`, `/ipn` (server-to-server webhook) | Returns only enabled methods. Payment records, idempotent webhooks, server-side amount check. No database repository of its own. |
| notifications | `/api/notifications` | admin `POST /test` | Order confirmation and status-change emails; optional SMS hook. No database. |
| social-boost | `/api/social` | `GET /share-links/:slug`, `/feed.xml` | Facebook / Instagram catalogue feed and share links; Meta Pixel and GA events on the frontend. No database. |

### 5. Storage and payment adapters

- **Storage** (`templates/modules/storage/adapters/`):
  - `cloudinary`: signed uploads; public URLs with transformations (resize, WebP / AVIF).
  - `s3`: one adapter for AWS S3 and S3-compatible services (Cloudflare R2, DigitalOcean Spaces, Backblaze B2, MinIO), selected by `S3_ENDPOINT`; presigned PUT.
  - `local`: local disk for development and single-server VPS.
- **Payments** (`templates/modules/payments/adapters/`):
  - `cod`: order stays pending, no redirect.
  - `sslcommerz`: sandbox and live modes, IPN validation.
  - `stripe`: Checkout Session, webhook signature verification.

### 6. CLI (`packages/cli/`)

- **Scaffolder** (`src/index.ts`, `src/prompts.ts`, `src/generator.ts`): prompts for project name, features, database, storage, payments, layout, and theme. Non-interactive flags: `--db`, `--storage`, `--payments`, `--layout`, `--theme`, `--features`, `--yes`. Unknown layouts fail early with a clear message.
- **Resolver** (`src/resolver.ts`): adds modules from `dependsOn` and `uses`; copies only the variant folder for the chosen database.
- **Generated files:** `store.config.json`, `.env.example` (only needed variables, with comments), merged `package.json` dependencies, `docker-compose.yml` for the chosen database (plus a volume for local storage), tailored README and next-steps message, first git commit. Refuses invalid names and non-empty folders.
- **Layouts:** all 20 store and landing templates can be selected with `--layout` (see section 8).
- **`create-storeblocks doctor`** (`src/doctor.ts`): checks env, database connection, storage access, and gateway credentials, with a fix for each problem.
- **Packaging:** `bin` points to `./dist/index.js`, `prepack` script and `files` list for npm; root `doctor` script; template sync script.
- **Tests** (`packages/cli/test/`): `resolver.test.ts` (dependency tree, layouts), `doctor.test.ts`.

### 7. Frontend base (`templates/frontend-base/`)

- **Stack:** Next.js App Router, TypeScript, Tailwind CSS (extended tokens), shadcn/ui-style primitives (Select with icons, checkbox, slider), lucide-react.
- **State:** `makeStore()` per request inside `StoreProvider.tsx`; RTK Query `baseApi.ts`, extended by each module with `injectEndpoints`.
- **API client** (`src/lib/api.ts`): expired customer sessions are retried once with a shared refresh.
- **SEO:** Server Components with direct fetch for home, listing, product, and category pages; metadata, Open Graph, `sitemap.ts`, `robots.ts`, product structured data.
- **Motion:** page transitions, add-to-cart feedback, hover states via `motion/react`; respects `prefers-reduced-motion`; `Reveal` keeps above-the-fold content visible before hydration.
- **Theme:** light and dark mode with a toggle; design tokens as CSS variables (`templates/themes/minimal.css`, `bold.css`, `elegant.css`).
- **Helpers** (`src/lib/`): Bangladesh address, phone, and email validation; shipping coverage; currency formatting with local symbols (`narrowSymbol`); catalogue query params; CSV; order timeline; YouTube / video URL parser.

### 8. Storefront

- **Store pages** (`src/app/(store)/`): home, shop / product listing with filters, product details, category pages, cart, checkout, order result, wishlist, about, contact, deals, order tracking.
- **Account pages:** login, register, forgot password, verify OTP, reset password, customer account (profile, addresses, order history, tracking).
- **Components** (`src/components/store/`): header and footer with store logo (`StoreMark`), category menu, mobile navigation drawer, product search, price and catalogue filters, product card actions, `SafeImage` with fallback, social icons, payment logos, newsletter form, order timeline with a status icon per stage, premium home page with deal countdown, FAQ accordion with 48px rows.
- **Checkout:** delivery areas and payment methods; cart and wishlist items refreshed from the catalogue; square cart thumbnails.
- **Templates** (`src/templates/registry.ts`), 20 in total, each with demo content, a logo, and AI-generated images:
  - Full stores (10): general (default), fashion, grocery, cosmetics, pharmacy (medicine), organic, honey, date-palm jaggery (khejur-gur), dry fruits, electronics.
  - Landing pages (10): Hivecrest Honey, Gurbari Bangla (gur bundle), Thread & Tide (fashion), Dewbloom Skin (cosmetics), Grainhouse Pantry (grocery), Sorisha Kitchen, SafeNest Care (medicine), Nutmeadow (dry fruits), Hushwave Audio (electronics), Carryall Co. (general).
- **Landing page system** (`src/components/store/landing/`, `src/lib/landing-*.ts`):
  - Content schema, defaults, and a server loader shared with the backend.
  - Four page layouts: classic, spotlight, immersive, showcase.
  - Hero variants: split, centered, reversed, immersive.
  - Product offer with quantity selector and inline checkout (COD-friendly order form).
  - Review slider with written and video reviews.
  - Landing header and footer with logo and mobile layout.
  - Managed landing frame with draft preview and image migration; `createLandingTemplate` factory.
- **Showcase site:** StoreBlocks home with theme cards (store logos and thumbnails), landing gallery with a layout filter, navbar links to every full store and landing page, and demo routes for every template (`/themes/[theme]`).

### 9. Admin dashboard (`/admin`)

- **Shell and menu:** `AdminShell.tsx`, feature list in `src/admin/features.ts` (overview, revenue, products, inventory, categories, brands, orders, couriers, users, coupons, reviews, shipping, notifications, landing content, settings).
- **Panels** (`src/admin/panels/`): sales, operations, catalog, people, insights, shipping areas.
- **Demo data:** six-month revenue dataset net of cancellations, with a monthly chart.
- **Landing content editor:** layout picker, brand colour presets and custom colours, image fields, text, reviews, drafts and publishing (saves to the browser until the API is connected).
- Status: the dashboard still runs on demo data; connecting it to the API is tracked in [Phase 6](#phase-6--storefront-and-admin-dashboard-v06) and [Phase 8.5](#phase-85--site-type-auto-connect-and-env-files-v085).

### 10. In-app documentation (`/docs`)

Pages: admin guide, architecture, CLI, databases, deployment (Vercel, Render / Railway, Atlas / Neon / Supabase, VPS), modules, payments, storage setup (Cloudinary, S3 + IAM + CORS, R2), themes and layouts, planning, tools. Includes the production checklist.

### 11. Work in progress on `feat/landing-pages-ai-media` (not yet committed)

Listed here so it is not forgotten; move each item up once it is committed.

- `HeroMedia.tsx`: hero image or video with play / pause control (English and Bangla labels).
- `LiveEditor.tsx` + `src/lib/live-edit.ts`: on-page editor inside the dashboard preview (`?preview=live`): click text to edit, add, move, and remove list items; changes are sent to the dashboard.
- `src/admin/panels/landing-editor/` (`fields.tsx`, `previews.tsx`): editor fields and previews.
- `packages/cli/src/theme-assets.ts` + test: generated projects keep only the chosen theme's images and skip `node_modules`, `.next`, `dist`, `.env`, and build info.

---

## Phase 0 — Foundation

**Goal:** Lock in the name, accounts, stack decisions, and repository basics.

- [x] ✅ Choose project name: **StoreBlocks**
- [x] ✅ Verify `storeblocks` and `create-storeblocks` are free on npm
- [x] ✅ Decide stack: TypeScript everywhere; Next.js, Tailwind, shadcn/ui, Motion, Redux Toolkit, RTK Query; Express; MongoDB (Mongoose) or PostgreSQL (Drizzle); pluggable storage and payments
- [ ] 🚧 Check `storeblocks.dev` domain and trademark databases (WIPO, USPTO) (initial web check found `storeblocks.org` and a defunct historical PassAlong Networks mark; verify registrar availability and active filings manually)
- [ ] 📋 Create npm organization `@storeblocks` (reserve the scope)
- [ ] 📋 Create GitHub organization `storeblocks` and main repository
- [x] ✅ Publish placeholder `create-storeblocks@0.0.1` with README linking to the repo (published `create-storeblocks@0.1.0` with README staged in `0.1.1`)
- [ ] 🚧 Enable 2FA on npm and GitHub accounts (npm 2FA is enabled; confirm GitHub 2FA)
- [x] ✅ Add `LICENSE` (MIT), initial `README.md`, and this `ROADMAP.md`
- [x] ✅ Set up npm workspaces, Turborepo, TypeScript, ESLint, Prettier, EditorConfig (`eslint.config.mjs`, `.prettierrc`, `.prettierignore`; lint runs in `.github/workflows/ci.yml`)

**Done when:** names are secured and the empty monorepo builds, type-checks, and lints in CI.

---

## Phase 1 — Modular Backend Core (v0.1)

**Goal:** Port the existing e-commerce API to TypeScript as self-contained modules behind repository interfaces. MongoDB implementations come first; every interface is designed for PostgreSQL from day one.

### Backend base

- [x] ✅ Express + TypeScript shell with helmet, CORS, rate limiting, compression
- [x] ✅ Central error handler and consistent API response format
- [x] ✅ Request validation middleware using shared Zod schemas
- [x] ✅ Env validation with Zod at startup
- [x] ✅ Pino structured logging
- [x] ✅ Health check endpoint: `GET /api/health`
- [x] ✅ **Dynamic module loader** that reads `store.config.json` and mounts each module's router
- [x] ✅ Database layer: MongoDB connection with retry and graceful shutdown
- [x] ✅ `UnitOfWork` interface + MongoDB implementation

### Shared package

- [x] ✅ `shared/` with Zod schemas and inferred types for every entity
- [x] ✅ IDs are always `string` in shared types (`ObjectId` and `uuid` stay inside repositories)
- [x] ✅ Common types: `Paginated<T>`, query/filter DTOs, API error shape

### Core modules (always included)

- [x] ✅ **auth**: register, login, logout, refresh token, forgot / reset password, email verification (`POST /request-email-verification`, `/resend-verification`, `/verify-email` added for both MongoDB and PostgreSQL)
- [x] ✅ **users**: profile, addresses, roles (customer, admin), admin user list
- [x] ✅ **products**: CRUD, images, variants (size / color), SKU, stock, slug, search, filter, sort, pagination
- [x] ✅ **categories**: CRUD, nested categories, slug
- [x] ✅ **orders**: create, status flow (pending → confirmed → processing → shipped → delivered / cancelled / returned), history, admin management
- [x] ✅ **settings**: store name, logo, contact info, social links, currency (stored in DB, managed from admin)

### Module contract

- [x] ✅ Every module: routes → controller → service → repository interface → `db/mongodb/` implementation
- [x] ✅ Every module exports `{ basePath, router }` and optional `{ seed }`
- [x] ✅ `module.json` for each core module, with `variants.db`
- [x] ✅ `module-kit`: Zod schema for manifests and a validation script

### Testing

- [x] ✅ Repository contract tests (one suite per repository, written to run against any implementation)
- [x] ✅ Integration tests for every core endpoint (Vitest + Supertest + mongodb-memory-server) (`templates/backend-base/test/core-modules.test.ts` + `storefront.test.ts`)

**Done when:** removing any non-core module folder and its config entry leaves a working API, and every repository passes its contract suite on MongoDB.

---

## Phase 2 — CLI MVP (v0.2)

**Goal:** `npx create-storeblocks my-shop` generates a working backend from the user's choices.

- [x] ✅ Interactive prompts: project name, features, database, storage, payments, package manager
- [x] ✅ Database prompt shows PostgreSQL as "coming in v0.5" until Phase 5 ships (no longer needed: PostgreSQL is available)
- [x] ✅ Non-interactive mode with flags and `--yes`
- [x] ✅ Dependency resolution from `dependsOn` and `uses` (selecting Reviews adds Auth and Products)
- [x] ✅ **Variant resolution**: for each module, copy only the folder matching the chosen database; drop all other variants
- [x] ✅ Copy base templates and the selected database base (`backend-base/db/<choice>`)
- [x] ✅ Generate `store.config.json`
- [x] ✅ Generate `.env.example` with only the variables the chosen modules and variants need, with comments
- [x] ✅ Merge `package.json` dependencies from all selected modules and variants
- [x] ✅ Install dependencies following the [Dependency Policy](#dependency-policy) (optional `--install` flag runs chosen package manager)
- [x] ✅ Initialize a git repository with a first commit
- [x] ✅ Friendly "next steps" message tailored to the choices
- [x] ✅ Validate project name; refuse to overwrite a non-empty folder
- [x] ✅ CLI tests: generate several combinations, assert no unselected variant code or package is present, and assert the output builds (`packages/cli/test/generator.test.ts`, `resolver.test.ts`, `doctor.test.ts`)

**Done when:** a developer can generate, configure, and run a backend in under five minutes, and the generated project contains only the chosen code.

---

## Phase 3 — Media Storage (v0.3)

**Goal:** Pluggable storage for product images, category and brand images, logo, favicon, and banners.

### Storage core

- [x] ✅ `StorageAdapter` interface: `getUploadUrl`, `delete`, `getPublicUrl`
- [x] ✅ **Direct browser uploads** via signed URLs (the file never passes through Express)
- [x] ✅ Upload rules enforced before signing: admin only, allowed types (jpg, png, webp, svg), max size
- [x] ✅ Store `{ key, provider, alt }` in the database, never a hard-coded URL, so providers and CDN domains can change
- [x] ✅ Delete files from storage when a product or image is removed
- [x] ✅ Admin upload component with drag-and-drop, preview, progress, and reordering

### Adapters

- [x] ✅ **Cloudinary**: signed uploads; `getPublicUrl` builds transformation URLs (resize, WebP/AVIF)
- [x] ✅ **S3**: one adapter for AWS S3 and every S3-compatible service (Cloudflare R2, DigitalOcean Spaces, Backblaze B2, MinIO), switched by `S3_ENDPOINT`; presigned PUT uploads
- [x] ✅ **Local disk**: for development and single-server VPS; CLI warns it does not work on Vercel, Render, or Railway

### Frontend integration

- [x] ✅ CLI writes `images.remotePatterns` in `next.config.ts` for the chosen provider
- [x] ✅ S3 and local images optimized by Next.js `<Image>`; Cloudinary images use Cloudinary transformations (`SafeImage.tsx` + `optimizeCloudinaryUrl`)
- [x] ✅ UI icons come from `lucide-react` in code, not from storage

### Testing

- [ ] 🚧 Adapter contract tests for all three adapters (S3 tested against MinIO in CI) (contract suites exist; MinIO in CI does not)

**Done when:** an admin can upload, display, and delete product images with each storage option.

---

## Phase 4 — Cart, Checkout and Payments (v0.4)

**Goal:** A complete purchase flow with local and international payment methods.

### Cart and shipping

- [x] ✅ **cart**: add, update quantity, remove, clear; guest cart merged into user cart on login
- [x] ✅ **shipping**: flat rate, inside / outside Dhaka rates, free-shipping threshold
- [x] ✅ Checkout: address, shipping method, payment method, order summary
- [x] ✅ Order creation, stock decrement, and coupon use in one `UnitOfWork` transaction
- [x] ✅ Stock release on payment failure or timeout (atomic, idempotent restock in `markPaymentFailed` on both MongoDB and PostgreSQL)

### Payment core

- [x] ✅ `PaymentAdapter` interface: `initiate(order)`, `verify(req)`, `handleWebhook(req)`
- [x] ✅ `GET /api/payments/methods` returns only enabled methods
- [x] ✅ Payment records with transaction ID, amount, status, gateway, raw response
- [x] ✅ Idempotent webhook handling
- [x] ✅ Server-side amount verification (never trust client totals)
- [x] ✅ Success, failure, and cancel redirect handling
- [x] ✅ Contract test suite every gateway must pass

### Gateways

- [x] ✅ **Cash on Delivery**: order marked pending, no redirect
- [x] ✅ **SSLCommerz**: sandbox and live modes, IPN validation
- [x] ✅ **Stripe**: Checkout Session, webhook signature verification

**Done when:** a test order completes end to end with COD, SSLCommerz sandbox, and Stripe test mode.

---

## Phase 5 — PostgreSQL + Drizzle (v0.5)

**Goal:** Full parity between MongoDB and PostgreSQL. Users choose either; everything else stays identical.

- [x] ✅ PostgreSQL base: `pg` connection pool, Drizzle client, graceful shutdown
- [x] ✅ `UnitOfWork` PostgreSQL implementation (`db.transaction()`)
- [x] ✅ Drizzle schema file per module (`*.schema.ts`), discovered by a glob in `drizzle.config.ts`
- [x] ✅ Drizzle repository for every module built so far (core, storage records, cart, orders, payments, shipping)
- [x] ✅ Relational modeling where MongoDB embeds (e.g. `order_items` table vs embedded order items); repositories return the same shared types (`order_items` table with FK added in `orders.schema.ts` & hydrated in `PostgresOrderRepository`)
- [x] ✅ `uuid` primary keys; IDs exposed as `string`
- [ ] 📋 CLI runs `drizzle-kit generate` after copying modules so the project ships with its initial migration
- [x] ✅ Scripts: `db:migrate`, `db:studio`; optional auto-migrate on first start (`AUTO_MIGRATE=true` in PostgreSQL `connection.ts`)
- [x] ✅ Enable PostgreSQL in the CLI database prompt
- [ ] 📋 **CI matrix**: every repository contract suite and endpoint test runs on both `mongodb` and `postgresql`

**Rule from here on:** every new module ships both repository implementations, or CI fails.

**Done when:** the full test suite passes on both databases and a PostgreSQL store completes an order end to end.

---

## Phase 6 — Storefront and Admin Dashboard (v0.6)

**Goal:** Full-stack generation: backend + storefront + admin dashboard.

### Frontend base

- [x] ✅ Next.js App Router + TypeScript, Tailwind CSS, shadcn/ui, lucide-react
- [x] ✅ Redux store created per request with `makeStore()` inside a client Provider (no shared server state)
- [x] ✅ RTK Query `baseApi`; each module adds endpoints with `injectEndpoints`, so unselected modules add nothing
- [x] ✅ Token refresh handling in the RTK Query base query
- [x] ✅ Server Components with direct fetch for SEO pages (home, listings, product detail, category pages)
- [x] ✅ Config-driven navigation and admin menu (only selected features appear) (`getFeaturesForConfig` added in `src/admin/features.ts`)
- [x] ✅ Motion animations: page transitions, add-to-cart feedback, hover states; respects `prefers-reduced-motion`
- [x] ✅ SEO basics: metadata, Open Graph tags, sitemap, robots.txt, structured data for products
- [x] ✅ Responsive, mobile-first layouts; accessibility pass

### Storefront pages

- [x] ✅ Home, product listing with filters, product details, category pages
- [x] ✅ Cart (Redux slice persisted to localStorage, synced on login), checkout, order success / failure (`src/store/cartSlice.ts` + `syncGuestCartOnLogin`)
- [x] ✅ Login, register, forgot password
- [x] ✅ Customer account: profile, addresses, order history, order tracking

### Admin dashboard (`/admin` in the same Next.js app)

- [ ] 🚧 Overview: sales, orders, low stock (UI built with demo data; not yet connected to the API)
- [ ] 🚧 Products (with storage uploader), categories, orders, customers (UI built with demo data; not yet connected to the API)
- [ ] 🚧 Store settings: name, logo, contact, social links, currency, shipping rates (UI built with demo data; not yet connected to the API)
- [ ] 🚧 Config-driven admin menu

### CLI

- [ ] 🚧 Generates `frontend/` and `shared/` alongside `backend/` (frontend is generated; shared code lives in `backend/src/shared`)
- [x] ✅ One default theme and one default layout to start

**Done when:** a generated project gives a store owner a working storefront and admin panel with no code edits, on either database and any storage option.

---

## Phase 7 — Feature Modules (v0.7)

**Goal:** Complete the optional feature set. Each module ships its manifest, both database repositories, frontend components, admin pages, API slice, and tests.

- [x] ✅ **brands**: CRUD, brand pages, brand filter
- [x] ✅ **reviews**: ratings and reviews; hidden until **admin approval**; verified-purchase badge; moderation queue (`verifiedPurchase` field added to both MongoDB & PostgreSQL schemas and repos)
- [x] ✅ **coupons**: percentage and fixed discounts, minimum order, expiry, usage limits (total and per user), product / category restrictions (`perUserLimit`, `applicableProductIds`, `applicableCategoryIds` added to both MongoDB & PostgreSQL schemas and enforced in `coupons.service.ts`)
- [x] ✅ **social-boost**: promote products on social media (`buildProductOpenGraph`, WhatsApp/Facebook/Messenger/X/LinkedIn share buttons, XML feed, pixel events, and `isFeatured` boost flag)
  - Share buttons (Facebook, WhatsApp, Messenger, X, LinkedIn)
  - Rich Open Graph previews per product
  - Facebook / Instagram product catalog feed
  - Meta Pixel and Google Analytics events (view, add-to-cart, purchase)
  - Admin "boost" toggle to feature products on the home page
- [x] ✅ **wishlist**: save products for later
- [x] ✅ **notifications**: order confirmation and status-change emails; optional SMS hook
- [x] ✅ **landing-order**: single-page inline order form for product landing pages (`templates/modules/landing-order/`)

**Done when:** every module marked v0.7 in the [Module Catalog](#module-catalog) can be selected independently and passes CI on both databases.

---

## Phase 8 — Themes and Product Types (v0.8)

**Goal:** Let users choose how their store looks and how products are presented.

### Themes (visual style)

- [x] ✅ Design tokens as CSS variables (colors, fonts, radius, spacing, shadows), compatible with shadcn/ui
- [x] ✅ Light and dark mode for every theme
- [x] ✅ Themes: **Minimal**, **Bold**, **Elegant**, each with its own Motion presets (subtle to expressive) (`src/components/motion/presets.ts`)
- [x] ✅ Runtime theme switching from the admin dashboard (theme name stored in DB) (`theme` field added to `settings` in MongoDB & PostgreSQL)
- [x] ✅ Brand color override from admin settings (`brandColor` field added to `settings` in MongoDB & PostgreSQL)

### Product types (layout and fields)

- [x] ✅ **Fashion**: size / color variants, size guide, lookbook grid (`FashionExtras.tsx`)
- [x] ✅ **Electronics**: spec tables, product comparison, warranty info (`ElectronicsExtras.tsx`)
- [x] ✅ **Grocery**: weight / unit pricing, quick-add, delivery slots (`GroceryExtras.tsx`)
- [x] ✅ **Single-product landing**: hero, benefits, testimonials, FAQ, inline order form

### Contributor support

- [x] ✅ Generators: `pnpm new:theme`, `pnpm new:layout` (`npm run new:theme`, `npm run new:module`)
- [x] ✅ Visual regression tests (Playwright screenshots) (`playwright.config.ts`, `e2e/themes.spec.ts`)

**Done when:** every theme works with every product type.

---

## Phase 8.5 — Site Type, Auto-Connect and Env Files (v0.8.5)

**Goal:** The user chooses a **full store** or a **landing page only**. The CLI installs only the APIs and admin pages that choice needs, connects the frontend to the backend automatically, and writes a `.env.example` for each app. The user fills in real values and runs both apps, with no code changes.

### Site type selection

- [x] ✅ First CLI prompt after the project name: **"What are you building?"**
  - **Full e-commerce store**: home, catalogue, category, product, cart, checkout, account, and the full admin dashboard
  - **Landing page only**: one product landing page (single or bundle) with an inline order form and a landing-focused admin
- [x] ✅ Non-interactive flag: `--site store|landing`
- [ ] 🚧 The theme / layout prompt shows only the choices for that site type (store themes for a full store, landing templates for a landing page)
- [x] ✅ Saved as `siteType` in `store.config.json`; the generator, module loader, and admin menu all read it
- [x] ✅ Feature prompt pre-selects and hides modules that do not apply to the chosen site type

### APIs and admin installed per site type

| | Full store | Landing page only |
|---|---|---|
| Backend modules | auth, users, products, categories, brands, cart, orders, shipping, payments, coupons, reviews, wishlist, notifications, settings, storage, plus any selected features | auth (admin only), products (landing products), orders, landing-order, landing-content, shipping, payments, notifications, settings, storage |
| Storefront pages | home, listing, category, product, cart, checkout, account, order result | landing page, checkout / order form, order result |
| Admin dashboard | overview, products, categories, brands, orders, customers, coupons, reviews, settings | overview, **landing content**, landing products, orders, settings |
| Customer accounts | Yes | No (guest checkout only) |

- [x] ✅ Module manifests declare `siteTypes: ["store", "landing"]`; the resolver drops modules not allowed for the chosen site type
- [ ] 📋 A landing project contains **no** catalogue, cart, account, or unused admin code and installs none of their packages
- [ ] 📋 Admin menu is generated from the installed modules, so a landing project never shows a link to a missing page
- [ ] 📋 CLI tests: generate both site types on both databases and assert that only the expected routes, pages, and packages exist

### Auto-connect frontend and backend

- [ ] 📋 When both apps are generated, the frontend calls the backend with **no manual wiring**:
  - `NEXT_PUBLIC_API_URL` defaults to the backend's local port (`http://localhost:4000`)
  - Backend `CORS_ORIGIN` / `FRONTEND_URL` defaults to the frontend's local URL (`http://localhost:3000`)
  - Each installed module registers its RTK Query endpoints with `baseApi.injectEndpoints`, and Server Components fetch through one shared `apiFetch` helper that reads the same base URL
- [ ] 📋 Demo data (localStorage) is replaced by real API calls in generated projects; the frontend falls back to demo data only when `NEXT_PUBLIC_DEMO_MODE=true`
- [x] ✅ Startup health check: the frontend shows a clear "Backend not reachable at `<url>`" message (dev only) instead of empty pages (`src/components/store/BackendHealthBanner.tsx`)
- [ ] 📋 `npm run dev` at the project root starts both apps together; `npx create-storeblocks doctor` checks the connection
- [x] ✅ Frontend-only or backend-only generation is still possible (`--only frontend|backend`); then the user sets the other app's URL in `.env`

### Environment files

- [x] ✅ Generate **`backend/.env.example`** and **`frontend/.env.example`**, each listing every variable that app needs for the chosen site type, database, storage, and payments, and nothing else
- [x] ✅ Every variable has a comment: what it is, where to get the real value (with a link to the provider's dashboard), and whether it is required
- [x] ✅ Safe local defaults are filled in (ports, local URLs); secrets and provider keys are left empty
- [x] ✅ Next steps tell the user to copy each file (`cp .env.example .env` in `backend/`, `cp .env.example .env.local` in `frontend/`), paste the real values, and run
- [x] ✅ Both apps validate their env with Zod at startup and name each missing or invalid variable (`backend/src/config/env.ts` and `frontend/src/lib/env.ts`)
- [x] ✅ Secret variables (database URL, JWT secrets, payment and storage keys) appear only in the backend file; the frontend file contains only `NEXT_PUBLIC_*` values
- [x] ✅ `.env`, `.env.local`, and other real env files are git-ignored in the generated project; only the `.env.example` files are committed

Example (landing page, MongoDB, Cloudinary, COD + SSLCommerz):

```bash
# backend/.env.example
PORT=4000
FRONTEND_URL=http://localhost:3000
MONGODB_URI=                 # required: MongoDB Atlas → Connect → Drivers
JWT_ACCESS_SECRET=           # required: any long random string
JWT_REFRESH_SECRET=          # required: a different long random string
ADMIN_EMAIL=                 # required: first admin account
ADMIN_PASSWORD=              # required
CLOUDINARY_CLOUD_NAME=       # required: Cloudinary → Dashboard
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
SSLC_STORE_ID=               # required: SSLCommerz merchant panel
SSLC_STORE_PASSWORD=
SSLC_IS_LIVE=false

# frontend/.env.example
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### Landing page content managed from the dashboard

- [ ] 🚧 **landing-content** module: stores every landing page section in the database (both MongoDB and PostgreSQL repositories) and serves it at `GET /api/landing` (public) and `PUT /api/admin/landing` (admin only) (schema, routes and both database repositories exist in the `storefront` module; dashboard not yet connected)
- [ ] 🚧 Admin can edit **all** content, with no code changes: (dashboard editor done for brand, colours, layout, images, text and reviews; saves to the browser until the API is connected; hero video not finished)
  - Brand: name, logo, brand colours (presets or custom), layout (classic, spotlight, immersive, showcase)
  - Hero: headline, subheading, call-to-action text, hero **image or video** (upload or YouTube / MP4 link)
  - Products: name, price, compare-at price, images, stock, bundle options
  - Story, benefits, highlights, and their images
  - Reviews: name, rating, text, photo or video
  - FAQ, guarantee, delivery info, contact and social links
  - SEO: page title, description, Open Graph image
- [ ] 📋 All images and videos upload through the chosen storage adapter (signed direct uploads)
- [ ] 📋 Live preview in the dashboard before publishing; draft and published versions
- [ ] 📋 Landing page is rendered with Server Components from the published content (SEO-friendly) and revalidated when the admin publishes
- [x] ✅ Seeded with the chosen template's demo content on first run, so the page looks complete before any editing

**Done when:** a user picks "Landing page only", fills in the two `.env` files, runs `npm run dev`, and edits every part of the landing page from the dashboard; a user who picks "Full store" gets every e-commerce API and admin page connected to the storefront, also without code changes.

---

## Phase 9 — Zero-Code Setup and Deployment (v0.9)

**Goal:** Deliver on the promise: fill in `.env`, run, deploy.

- [ ] 📋 Startup env validation with clear messages for every choice
      (e.g. "Storage is `s3` but `S3_BUCKET` is missing", "SSLCommerz is enabled but `SSLC_STORE_ID` is missing")
- [x] ✅ First-run seed: create admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD`
- [x] ✅ Optional demo data seed (`npm run seed:demo`), with demo images uploaded to the chosen storage (`upload-demo-image.ts` helper added)
- [x] ✅ Single command to run both apps locally: `npm run dev`
- [x] ✅ `docker-compose.yml` generated for the chosen database (MongoDB or PostgreSQL) and, for local storage, a volume; MinIO service optional
- [x] ✅ Deployment configs and guides: (`frontend/vercel.json` and `render.yaml` generated by CLI; deployment guides in `/docs/deployment`)
  - Vercel (frontend)
  - Render / Railway (backend)
  - MongoDB Atlas, Neon, Supabase (databases)
  - VPS with Docker and Nginx
- [ ] 🚧 Storage setup guides: Cloudinary account, S3 bucket + IAM + CORS, Cloudflare R2 (in the in-app docs)
- [x] ✅ Generated project README tailored to the selected features, database, storage, and payments
- [x] ✅ Production checklist (HTTPS, secrets, backups, live payment keys, storage CORS)
- [x] ✅ `npx create-storeblocks doctor`: checks env, database connection, storage access, and gateway credentials

**Done when:** a non-developer following the generated README can deploy a store without touching code.

---

## Phase 10 — Open-Source Readiness (v0.10)

**Goal:** Make the project safe and easy for others to contribute to.

### Documentation

- [ ] 🚧 `README.md` with demo GIF, quick start, and feature list (README done; demo GIF not yet)
- [x] ✅ `CONTRIBUTING.md`: local setup, how to add a module, a database variant, a storage adapter, a payment gateway, a theme, or a layout; commit conventions
- [x] ✅ `CODE_OF_CONDUCT.md` (Contributor Covenant)
- [x] ✅ `SECURITY.md` with private vulnerability reporting
- [ ] 🚧 Documentation site (Nextra or Docusaurus) on `storeblocks.dev` (docs pages exist inside the frontend at `/docs`; not yet a separate site)
- [x] ✅ Architecture docs: module manifest, variants, repository contract, storage and payment interfaces

### Contributor tooling

- [ ] 📋 Generators: `pnpm new:module <name> --type feature|payment|storage` (scaffolds both database variants and tests)
- [x] ✅ Issue templates: bug report, feature request, new module proposal, roadmap proposal
- [x] ✅ Pull request template with checklist
- [x] ✅ Labels: `good first issue`, `help wanted`, `module`, `payment`, `storage`, `database`, `theme`, `docs` (`.github/labels.json`)

### CI on every pull request

- [x] ✅ Lint, format, and type-check (`lint` and `typecheck` run in CI; `format:check` script configured)
- [x] ✅ Manifest validation (schema, `dependsOn` and `uses` references, every `db` variant present) (runs in `.github/workflows/ci.yml`)
- [ ] 📋 Unit and integration tests on **both databases**
- [x] ✅ Generation matrix: minimal and full feature sets × MongoDB / PostgreSQL × each storage adapter × each payment gateway; each must build and pass tests (`generation-matrix` job in `.github/workflows/ci.yml`)
- [ ] 📋 Storage and payment adapter contract tests
- [x] ✅ `npm audit` and Dependabot alerts (advisory `npm audit` in CI + `.github/dependabot.yml`)

### Governance and protection

- [ ] 📋 Branch protection on `main`: required reviews and passing CI
- [x] ✅ `CODEOWNERS` for `payments/`, `storage/`, `auth/`, and `packages/cli/`
- [x] ✅ Review policy for any new third-party dependency (added to `CONTRIBUTING.md`)
- [x] ✅ Changesets for versioning and automatic CHANGELOG (`.changeset/config.json`, `.changeset/README.md`)
- [x] ✅ npm publishing only from CI with provenance (`.github/workflows/release.yml`)

**Done when:** an outside contributor can add a module or adapter by following the docs, and CI catches mistakes without manual testing.

---

## Phase 11 — Public Launch (v1.0)

**Goal:** A stable, documented release.

### Release criteria

- [ ] 📋 All core and v0.7 modules stable on both databases, with test coverage on critical paths (auth, cart, checkout, payments, uploads)
- [ ] 📋 Three storage adapters, three payment gateways, three themes, four product types
- [ ] 📋 Deployment guides verified on every listed platform
- [ ] 📋 Security review of auth, upload, and payment modules
- [ ] 📋 At least one real store running in production on StoreBlocks
- [ ] 📋 Manifest format and contracts declared stable (breaking changes require a major version)

### Launch

- [ ] 📋 Live demo store and read-only demo admin
- [ ] 📋 Launch post and walkthrough video
- [ ] 📋 Share on LinkedIn, dev.to, Reddit, Hacker News, Product Hunt, and Bangladeshi developer communities
- [ ] 📋 Seed 10+ `good first issue` items (bKash, Nagad, new themes, translations)

---

## Phase 12 — Beyond 1.0

Ideas being considered after the stable release. Priorities will follow community demand.

### More payment gateways

- [ ] 💡 bKash
- [ ] 💡 Nagad
- [ ] 💡 PayPal
- [ ] 💡 Razorpay
- [ ] 💡 Paddle / Lemon Squeezy (digital products)

### More storage options

- [ ] 💡 Google Cloud Storage
- [ ] 💡 Azure Blob Storage
- [ ] 💡 ImageKit
- [ ] 💡 Uploadthing

### Database and ORM

- [ ] 💡 MySQL via Drizzle
- [ ] 💡 Prisma as an alternative ORM for PostgreSQL (revisit once Prisma 7 supports MongoDB; adds a third repository implementation per module)

### CLI power features

- [ ] 💡 `npx create-storeblocks add <module>` to add a feature to an existing project
- [ ] 💡 `npx create-storeblocks upgrade` to pull module updates safely
- [ ] 💡 `npx create-storeblocks switch storage <provider>` with a file migration script

### Store features

- [ ] 💡 Multi-language storefront (English, Bangla, more)
- [ ] 💡 Multi-currency
- [ ] 💡 Inventory alerts and purchase orders
- [ ] 💡 Courier integrations (Pathao, Steadfast, RedX)
- [ ] 💡 Abandoned cart recovery
- [ ] 💡 Customer loyalty points
- [ ] 💡 Blog / content pages
- [ ] 💡 Digital product downloads
- [ ] 💡 Runtime feature flags (enable / disable modules from admin)

### Ecosystem

- [ ] 💡 Community module registry (third-party modules installable by name)
- [ ] 💡 Premium themes marketplace
- [ ] 💡 Hosted, multi-tenant version of StoreBlocks

---

## Module Catalog

| Module | Type | Depends on | Variants | Target |
|---|---|---|---|---|
| auth | core | — | db | v0.1 |
| users | core | auth | db | v0.1 |
| products | core | — (uses storage) | db | v0.1 |
| categories | core | products | db | v0.1 |
| orders | core | auth, products | db | v0.1 |
| settings | core | auth | db | v0.1 |
| storage-cloudinary | storage | — | — | v0.3 |
| storage-s3 | storage | — | — | v0.3 |
| storage-local | storage | — | — | v0.3 |
| cart | feature | products | db | v0.4 |
| shipping | feature | orders | db | v0.4 |
| payment-cod | payment | orders | db | v0.4 |
| payment-sslcommerz | payment | orders | db | v0.4 |
| payment-stripe | payment | orders | db | v0.4 |
| brands | feature | products | db | v0.7 |
| reviews | feature | auth, products | db | v0.7 |
| coupons | feature | cart, orders | db | v0.7 |
| social-boost | feature | products | db | v0.7 |
| wishlist | feature | auth, products | db | v0.7 |
| notifications | feature | orders | — | v0.7 |
| landing-order | feature | orders | — | v0.7 |
| landing-content | feature | auth (uses storage) | db | v0.8.5 |

Exactly one storage adapter is selected per project. Any number of payment gateways can be selected (at least one).

---

## Dependency Policy

Generated projects install up-to-date packages without breaking:

1. **Only what was chosen.** Packages come from the selected modules and variants only. A MongoDB project never installs Drizzle; a Cloudinary project never installs the AWS SDK.
2. **Major versions are pinned** in each manifest (e.g. `"express": "^5"`). Users get the newest minor and patch releases within that major.
3. **Pre-1.0 packages are pinned tighter.** Packages below 1.0 (such as `drizzle-orm` and `drizzle-kit`) use a tilde range (`~0.x`), since their minor releases may contain breaking changes.
4. **Brand-new releases are avoided.** The CLI installs only versions published at least 14 days earlier (`npm install --before=<date>`), reducing exposure to compromised releases.
5. **Opt-in bleeding edge.** `--latest` installs every package at `@latest`, with a warning.
6. **Lockfiles are kept.** Each generated project commits its lockfile so deployments are reproducible.
7. **Weekly compatibility check.** A scheduled CI job generates full projects for every database and storage combination with `--latest`, runs the test suites, and opens a pull request to raise versions when everything passes.

---

## Security Commitments

- Passwords hashed with bcrypt; JWT secrets required at startup; tokens in httpOnly cookies
- Rate limiting on authentication, upload-signing, and checkout endpoints
- Payment amounts always verified server-side
- Webhook signatures verified for every gateway that supports them
- Upload URLs signed only for admins, with type and size limits and short expiry
- No secrets in generated code; everything comes from `.env`
- Admin routes protected by role checks and covered by tests
- Private vulnerability reporting through GitHub Security Advisories
- Maintainer review required for changes to `auth`, `payments`, `storage`, and the CLI

---

## Success Metrics

| Metric | Target by v1.0 |
|---|---|
| Time from `npx` to running store locally | Under 5 minutes |
| Time to first production deploy (following docs) | Under 30 minutes |
| Generated combinations passing the CI matrix | 100% |
| Generated projects containing unselected code or packages | 0 |
| Production stores built with StoreBlocks | 10+ |
| External contributors | 10+ |
| Community-contributed modules, adapters, or themes | 3+ |
| GitHub stars | 500+ |

---

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Two databases double the work per module | Shared contracts, contract test suites, generators that scaffold both variants, CI failing when one is missing |
| Database behavior differs (IDs, relations, transactions) | IDs as strings in shared types, `UnitOfWork` abstraction, repositories return identical shared types |
| Combination explosion (features × databases × storage × payments) | Strict module isolation, typed contracts, generation matrix in CI |
| Dependency updates break generated projects | Major pinning, tilde for pre-1.0, 14-day release delay, weekly compatibility CI |
| Malicious code through contributions or dependencies | CODEOWNERS, required reviews, dependency review, provenance publishing |
| Payment or upload bugs harm store owners | Contract tests, server-side verification, signed uploads, sandbox testing required before merge |
| Local storage used on ephemeral hosts and files lost | CLI warning, `doctor` check, deployment docs |
| Maintainer burnout | Clear guides, generators, co-maintainers per area (payments, storage, databases, themes) |
| Scope creep | Non-goals list; roadmap proposals discussed before work starts |

---

## How to Contribute to the Roadmap

1. **Pick something up.** Look for items marked 📋 with an open issue labeled `help wanted` or `good first issue`.
2. **Propose something new.** Open a **Roadmap proposal** issue describing the problem, who it helps, and a rough approach.
3. **Discuss before building.** For new modules, gateways, storage adapters, or themes, comment on the issue first so effort is not wasted.
4. **Follow the contracts.** Use `pnpm new:module`, implement both database variants, and make sure CI passes.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup and guidelines.

---

*Last updated: December 2026*
