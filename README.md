<div align="center">

# StoreBlocks

**Scaffold a production-ready, full-stack e-commerce store or landing page in minutes.**

Choose your features, database, storage, payment gateways, and theme. Add your `.env` and deploy.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-store--blocks.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://store-blocks.vercel.app/)
[![npm version](https://img.shields.io/npm/v/create-storeblocks?style=for-the-badge&logo=npm&color=cb3837)](https://www.npmjs.com/package/create-storeblocks)
[![CI](https://github.com/parvejme24/store-blocks/actions/workflows/ci.yml/badge.svg)](https://github.com/parvejme24/store-blocks/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](./LICENSE)

[Live Demo](https://store-blocks.vercel.app/) · [Admin Demo](https://store-blocks.vercel.app/admin) · [Docs](https://store-blocks.vercel.app/docs) · [Roadmap](./ROADMAP.md) · [Report Bug](https://github.com/parvejme24/store-blocks/issues)

</div>

```bash
npx create-storeblocks my-shop
```

> **Status:** Active development. Follow the [Roadmap](./ROADMAP.md) and [PLAN.md](./PLAN.md) for current progress and upcoming milestones.

---

## Live Preview

Explore the live storefront, templates, admin dashboard, and documentation without installing anything:

| Destination | Link |
|---|---|
| Storefront & Template Showcase | [store-blocks.vercel.app](https://store-blocks.vercel.app/) |
| Admin Dashboard (Demo) | [store-blocks.vercel.app/admin](https://store-blocks.vercel.app/admin) |
| Documentation | [store-blocks.vercel.app/docs](https://store-blocks.vercel.app/docs) |

---

## Table of Contents

- [Why StoreBlocks?](#why-storeblocks)
- [Quick Start](#quick-start)
- [Tech Stack](#tech-stack)
- [Included Modules](#included-modules)
- [Themes & Templates](#themes--templates)
- [Project Structure](#project-structure)
- [Local Development](#local-development)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

---

## Why StoreBlocks?

Every online store needs the same foundation: authentication, products, categories, cart, checkout, orders, payments, and an admin panel. Developers end up rebuilding it for every client.

StoreBlocks generates a clean, modular full-stack codebase with **only the code you choose**:

- **Modular features** — include only what you need (reviews, coupons, brands, wishlist, social boost, and more)
- **Database choice** — **MongoDB** (Mongoose) or **PostgreSQL** (Drizzle ORM)
- **Storage adapters** — Cloudinary, AWS S3, S3-compatible (Cloudflare R2, DigitalOcean Spaces, SeaweedFS), or local disk
- **Payment gateways** — Cash on Delivery, SSLCommerz, Stripe
- **Storefront modes** — full multi-page e-commerce store or conversion-focused landing page
- **Built-in admin dashboard** — manage catalog, orders, customers, inventory, and landing content out of the box

---

## Quick Start

### Interactive (recommended)

```bash
npx create-storeblocks my-shop
cd my-shop
cp .env.example .env    # fill in your credentials
npm run dev
```

### Non-Interactive (CI / scripts)

Full e-commerce store with PostgreSQL, S3, and SSLCommerz:

```bash
npx create-storeblocks my-shop \
  --site store \
  --features auth,products,categories,cart,coupons \
  --db postgresql \
  --storage s3 \
  --payments cod,sslcommerz \
  --layout fashion \
  --theme minimal \
  --yes
```

Single-product landing page with MongoDB and Cash on Delivery:

```bash
npx create-storeblocks honey-landing \
  --site landing \
  --db mongodb \
  --storage local \
  --payments cod \
  --layout honey-landing \
  --theme elegant \
  --yes
```

### Health Check

Verify your local setup and generated configuration:

```bash
npx create-storeblocks doctor
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Database** | MongoDB + Mongoose **or** PostgreSQL + Drizzle ORM |
| **Frontend** | Next.js (App Router), Tailwind CSS, shadcn/ui, Motion |
| **State & Data Fetching** | Redux Toolkit, RTK Query |
| **Media Storage** | Cloudinary, AWS S3, S3-compatible, or local disk |
| **Payments** | Cash on Delivery, SSLCommerz, Stripe |
| **Local Containers** | Docker Compose (MongoDB, PostgreSQL, SeaweedFS S3) |

---

## Included Modules

| Category | Modules |
|---|---|
| **Core** | `auth`, `users`, `settings`, `storage`, `notifications` |
| **Catalog** | `products`, `categories`, `brands`, `reviews`, `storefront` |
| **Commerce** | `cart`, `orders`, `payments`, `shipping`, `coupons`, `wishlist` |
| **Growth & Landing** | `social-boost` (OG meta, XML feed, Meta Pixel, share buttons), `landing-order` |

Every module lives in `templates/modules/<name>/` with its own `module.json` manifest, backend routes/services/repositories, shared Zod schemas, and frontend API slice.

---

## Themes & Templates

**Full E-commerce Stores**

`default` · `fashion` · `electronics` · `grocery` · `cosmetics` · `medicine` · `organic` · `dry-fruits` · `honey` · `khejur-gur` · `gur-bundle`

**Landing Page Templates**

`fashion-landing` · `electronics-landing` · `grocery-landing` · `cosmetics-landing` · `medicine-landing` · `organic-landing` · `dry-fruits-landing` · `honey-landing` · `general-landing`

---

## Project Structure

```text
store-blocks/
├── packages/
│   ├── cli/                 # create-storeblocks CLI scaffolder & generator
│   └── module-kit/          # Manifest validation & shared module tooling
├── templates/
│   ├── backend-base/        # Express + TypeScript backend scaffold
│   ├── frontend-base/       # Next.js App Router storefront, admin & docs
│   ├── layouts/             # Product-type layouts
│   └── modules/             # 18 pluggable full-stack modules
├── docs/                    # Architecture, contracts, conventions & ADRs
└── scripts/                 # Contributor generators (new:module, new:theme)
```

---

## Local Development

```bash
git clone https://github.com/parvejme24/store-blocks.git
cd store-blocks
npm install
```

Common workspace commands:

| Command | Description |
|---|---|
| `npm run dev` | Run workspace dev tasks |
| `npm run build` | Build all packages |
| `npm run typecheck` | Typecheck all workspaces |
| `npm run lint` | Run ESLint across `packages/` |
| `npm run test` | Run unit and generator tests |
| `npm run validate:manifests` | Validate all module `module.json` manifests |
| `npm run new:module` | Scaffold a new pluggable module |
| `npm run new:theme` | Scaffold a new storefront theme |
| `npm run doctor` | Run environment diagnostics |

---

## Documentation

- [Live Docs Site](https://store-blocks.vercel.app/docs)
- [Roadmap](./ROADMAP.md)
- [Implementation Plan](./PLAN.md)
- [Architecture](./docs/architecture.md)
- [Module Manifest](./docs/module-manifest.md)
- [Contracts](./docs/contracts.md)
- [Conventions](./docs/conventions.md)
- [Architecture Decisions (ADR)](./docs/adr/)

---

## Contributing

Contributions are welcome — new modules, payment gateways, storage adapters, themes, layouts, documentation, and bug fixes.

Read [CONTRIBUTING.md](./CONTRIBUTING.md) to get started, and look for issues labeled `good first issue`.

## Security

Please do not report security vulnerabilities in public issues. See [SECURITY.md](./SECURITY.md) for responsible disclosure instructions.

## License

Licensed under the [MIT License](./LICENSE).

---

<div align="center">
  Developed by <a href="https://mdparvej.dev/">Md Parvej</a>
</div>
