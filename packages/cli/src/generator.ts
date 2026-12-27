import path from "node:path";
import fs from "fs-extra";
import { execa } from "execa";
import { GenerationPlan, Layout, StoreConfig } from "./types.js";
import { pruneRegistry, pruneThemeAssets, templateCopyFilter } from "./theme-assets.js";

/** Maps each store type to the storefront template id in frontend/src/templates. */
const TEMPLATE_FOR_LAYOUT: Record<Layout, string> = {
  fashion: "fashion",
  electronics: "electronics",
  grocery: "grocery",
  cosmetics: "cosmetics",
  medicine: "medicine",
  organic: "organic",
  honey: "honey",
  "khejur-gur": "khejur-gur",
  "dry-fruits": "dry-fruits",
  "honey-landing": "honey-landing",
  "gur-bundle": "gur-bundle",
  "fashion-landing": "fashion-landing",
  "grocery-landing": "grocery-landing",
  "cosmetics-landing": "cosmetics-landing",
  "medicine-landing": "medicine-landing",
  "organic-landing": "organic-landing",
  "dry-fruits-landing": "dry-fruits-landing",
  "electronics-landing": "electronics-landing",
  "general-landing": "general-landing",
  general: "default",
  landing: "honey-landing"
};

export async function generateProject(
  plan: GenerationPlan,
  templatesDir: string
): Promise<void> {
  const { choices, allModules, envVars, optionalEnvVars, dependencies, devDependencies } = plan;
  const targetDir = choices.targetDir;

  // 1. Ensure target directory exists and is empty
  await fs.ensureDir(targetDir);
  const filesInTarget = await fs.readdir(targetDir);
  if (filesInTarget.length > 0) {
    throw new Error(`Target directory '${targetDir}' is not empty. Please choose an empty folder.`);
  }

  // 2. Copy backend base (unless --only frontend)
  const includeBackend = choices.only !== "frontend";
  const includeFrontend = choices.only !== "backend";
  const backendSrc = path.join(templatesDir, "backend-base");
  const backendDest = path.join(targetDir, "backend");
  if (includeBackend) {
    await fs.copy(backendSrc, backendDest, { filter: templateCopyFilter });
  }

  // Copy frontend base (unless --only backend)
  const frontendSrc = path.join(templatesDir, "frontend-base");
  const frontendDest = path.join(targetDir, "frontend");
  if (includeFrontend && (await fs.pathExists(frontendSrc))) {
    await fs.copy(frontendSrc, frontendDest, { filter: templateCopyFilter });

    // Only the chosen storefront template is listed, and only the images it uses are copied.
    const templateId = TEMPLATE_FOR_LAYOUT[choices.layout];
    const registryPath = path.join(frontendDest, "src", "templates", "registry.ts");
    if (await fs.pathExists(registryPath)) {
      await pruneRegistry(registryPath, templateId);
      await pruneThemeAssets(frontendDest, templateId);
    }

    // Copy storefront layouts
    const layoutsSrc = path.join(templatesDir, "layouts");
    const layoutsDest = path.join(frontendDest, "src", "layouts");
    if (await fs.pathExists(layoutsSrc)) {
      await fs.copy(layoutsSrc, layoutsDest, { filter: templateCopyFilter });
    }

    // Apply chosen theme tokens
    const themeSrc = path.join(templatesDir, "themes", `${choices.theme}.css`);
    if (await fs.pathExists(themeSrc)) {
      const themeCss = await fs.readFile(themeSrc, "utf-8");
      const globalsCssPath = path.join(frontendDest, "src", "app", "globals.css");
      if (await fs.pathExists(globalsCssPath)) {
        const currentGlobals = await fs.readFile(globalsCssPath, "utf-8");
        await fs.writeFile(globalsCssPath, `${themeCss}\n\n${currentGlobals}`);
      }
    }
  }

  // Configure database variant inside backend/src/db
  const chosenDb = choices.database;
  const dbDir = path.join(backendDest, "src", "db");
  const otherDb = chosenDb === "mongodb" ? "postgresql" : "mongodb";
  const otherDbDir = path.join(dbDir, otherDb);

  if (includeBackend) {
    // Remove the unchosen database base
    if (await fs.pathExists(otherDbDir)) {
      await fs.remove(otherDbDir);
    }

    // Update backend connection.ts and unit-of-work.ts
    await fs.writeFile(
      path.join(dbDir, "connection.ts"),
      `export * from "./${chosenDb}/connection.js";\n`
    );
    await fs.writeFile(
      path.join(dbDir, "unit-of-work.ts"),
      `export * from "./${chosenDb}/unit-of-work.js";\n`
    );
  }

  // 4. Copy selected modules as flat folders: backend/src/modules/<name>/<name>.*.ts
  //    Template-only files (module.json, README.md) stay in the CLI. The chosen database
  //    variant is copied next to the other files; frontend parts go to frontend/src/modules.
  const targetModulesDir = path.join(backendDest, "src", "modules");
  await fs.ensureDir(targetModulesDir);
  const modulesTemplatesDir = path.join(templatesDir, "modules");

  // Modules with routes, in mount order, for store.config.json
  const routableModules: string[] = [];
  const storageAdapters: string[] = [];
  const paymentAdapters: string[] = [];

  for (const modName of allModules) {
    if (modName.startsWith("storage-")) {
      storageAdapters.push(modName.replace("storage-", ""));
      continue;
    }
    if (modName.startsWith("payment-")) {
      paymentAdapters.push(modName.replace("payment-", ""));
      continue;
    }

    const modSrc = path.join(modulesTemplatesDir, modName);
    if (!(await fs.pathExists(modSrc))) continue;
    const modDest = path.join(targetModulesDir, modName);

    await copyModuleSources(modSrc, modDest);

    const manifestPath = path.join(modSrc, "module.json");
    const manifest = (await fs.pathExists(manifestPath)) ? await fs.readJson(manifestPath) : {};

    const variant = manifest.variants?.db?.[chosenDb];
    if (variant?.path) {
      await copyModuleSources(path.join(modSrc, variant.path), modDest);
    }

    const moduleFrontendSrc = path.join(modSrc, "frontend");
    if ((await fs.pathExists(moduleFrontendSrc)) && (await fs.pathExists(frontendDest))) {
      await fs.copy(moduleFrontendSrc, path.join(frontendDest, "src", "modules", modName), { filter: templateCopyFilter });
    }

    if (manifest.backend?.basePath) {
      routableModules.push(modName);
    }
  }

  // Storage is always installed; payments only when orders are.
  await copyAdapterModule("storage", storageAdapters, "registerStorageAdapter", "storage.registry.js");
  routableModules.push("storage");
  if (allModules.includes("orders")) {
    await copyAdapterModule("payments", paymentAdapters, "registerPaymentAdapter", "payments.registry.js");
    routableModules.push("payments");
  }

  /** Copies modules/<name>/ core files plus the chosen adapters into adapters/, and writes adapters/index.ts. */
  async function copyAdapterModule(
    name: string,
    adapters: string[],
    registerFn: string,
    registryFile: string
  ): Promise<void> {
    const src = path.join(modulesTemplatesDir, name);
    const dest = path.join(targetModulesDir, name);
    await copyModuleSources(src, dest);
    const adaptersDest = path.join(dest, "adapters");
    await fs.ensureDir(adaptersDest);
    const lines = [
      "// Generated by create-storeblocks: the adapters chosen at setup.",
      `import { ${registerFn} } from "../${registryFile}";`
    ];
    const registrations: string[] = [];
    for (const adapter of adapters) {
      await copyModuleSources(path.join(src, "adapters", adapter), adaptersDest);
      const id = `${toCamel(adapter)}Adapter`;
      lines.push(`import { ${id} } from "./${adapter}.adapter.js";`);
      registrations.push(`${registerFn}(${id});`);
    }
    await fs.writeFile(path.join(adaptersDest, "index.ts"), [...lines, "", ...registrations, ""].join("\n"));
  }

  // 5. Write store.config.json
  const siteType = choices.siteType ?? "store";
  const storeConfig: StoreConfig = {
    name: choices.projectName,
    siteType,
    database: choices.database,
    storage: choices.storage,
    payments: choices.payments,
    layout: choices.layout,
    theme: choices.theme,
    modules: routableModules,
    createdAt: new Date().toISOString()
  };

  await fs.writeJson(path.join(targetDir, "store.config.json"), storeConfig, { spaces: 2 });

  // 5b. Tell the storefront which home-page template to render
  const storefrontConfigDir = path.join(targetDir, "frontend", "src", "config");
  if (await fs.pathExists(path.join(targetDir, "frontend", "src"))) {
    await fs.ensureDir(storefrontConfigDir);
    await fs.writeFile(
      path.join(storefrontConfigDir, "storefront.ts"),
      [
        "/**",
        " * Storefront settings. Generated by create-storeblocks from the store type you chose.",
        " * The root page shows the shop home for this store type. The same page is at /shop.",
        " */",
        `export const HOME_MODE: "landing" | "store" = "${siteType}";`,
        `export const STORE_NAME = ${JSON.stringify(choices.projectName)};`,
        "",
        "/** Template id for the shop home. See src/templates/registry.ts. */",
        `export const ACTIVE_TEMPLATE_ID = "${TEMPLATE_FOR_LAYOUT[choices.layout]}";`,
        "",
        "/** District the store ships from: addresses here use the \"Inside city\" delivery zone. */",
        `export const STORE_HOME_DISTRICT = "Dhaka";`,
        ""
      ].join("\n")
    );
  }

  // 6. Generate backend/.env.example, frontend/.env.example, and root .env.example
  const ENV_HINTS: Record<string, string> = {
    MONGODB_URI: "required: MongoDB Atlas -> Connect -> Drivers (or local docker-compose)",
    DATABASE_URL: "required: PostgreSQL connection URI (Neon, Supabase, or local docker-compose)",
    AUTO_MIGRATE: "optional: set to true to run Drizzle migrations automatically on startup",
    JWT_ACCESS_SECRET: "required: long random string (at least 16 chars)",
    JWT_REFRESH_SECRET: "required: different long random string (at least 16 chars)",
    ADMIN_EMAIL: "required: first admin account email for seed:admin",
    ADMIN_PASSWORD: "required: first admin account password for seed:admin",
    CLOUDINARY_CLOUD_NAME: "required: Cloudinary -> Dashboard",
    CLOUDINARY_API_KEY: "required: Cloudinary -> Dashboard",
    CLOUDINARY_API_SECRET: "required: Cloudinary -> Dashboard",
    S3_BUCKET: "required: AWS S3 / R2 / Spaces / MinIO bucket name",
    S3_REGION: "required: bucket region (use 'auto' for Cloudflare R2)",
    S3_ACCESS_KEY_ID: "required: S3 access key ID",
    S3_SECRET_ACCESS_KEY: "required: S3 secret access key",
    S3_ENDPOINT: "optional: set for R2, DigitalOcean Spaces, Backblaze B2, or MinIO",
    S3_PUBLIC_URL: "optional: public CDN or bucket base URL",
    SSLCOMMERZ_STORE_ID: "required: SSLCommerz merchant panel",
    SSLCOMMERZ_STORE_PASSWORD: "required: SSLCommerz merchant panel",
    SSLCOMMERZ_IS_SANDBOX: "true for sandbox, false for live production",
    SMTP_HOST: "optional: SMTP server host for order & OTP emails",
    SMTP_PORT: "optional: SMTP port (e.g. 587)",
    SMTP_USER: "optional: SMTP username",
    SMTP_PASS: "optional: SMTP password or app password",
    SMTP_FROM: "optional: sender email address",
    STRIPE_SECRET_KEY: "required: Stripe Dashboard -> Developers -> API keys",
    STRIPE_WEBHOOK_SECRET: "required: Stripe Dashboard -> Webhooks"
  };

  const formatEnvLine = (key: string, commentOut = false) => {
    const hint = ENV_HINTS[key];
    const prefix = commentOut ? "# " : "";
    return hint ? `${prefix}${key}= # ${hint}\n` : `${prefix}${key}=\n`;
  };

  const reservedVars = new Set([
    "NODE_ENV",
    "PORT",
    "FRONTEND_URL",
    "API_URL",
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
    "MONGODB_URI",
    "DATABASE_URL"
  ]);

  let backendEnvContent = `# StoreBlocks Backend Environment Variables for ${choices.projectName}\n`;
  backendEnvContent += `# Copy to backend/.env and fill in real values. Never commit backend/.env.\n\n`;
  backendEnvContent += `NODE_ENV=development\nPORT=4000\nFRONTEND_URL=http://localhost:3000\n`;
  backendEnvContent += `API_URL=http://localhost:4000 # public URL of this API for payment redirects & webhooks\n`;
  backendEnvContent += `JWT_ACCESS_SECRET=replace_with_super_secret_key_at_least_16_chars # ${ENV_HINTS.JWT_ACCESS_SECRET}\n`;
  backendEnvContent += `JWT_REFRESH_SECRET=replace_with_super_refresh_key_at_least_16_chars # ${ENV_HINTS.JWT_REFRESH_SECRET}\n\n`;

  backendEnvContent += `# Database Connection (matches docker-compose.yml)\n`;
  if (choices.database === "mongodb") {
    backendEnvContent += `MONGODB_URI=mongodb://localhost:27017/storeblocks\n\n`;
  } else {
    backendEnvContent += `DATABASE_URL=postgresql://storeblocks:storeblocks_password@localhost:5432/storeblocks\n\n`;
  }

  backendEnvContent += `# First admin account (used by npm run seed:admin)\n`;
  backendEnvContent += formatEnvLine("ADMIN_EMAIL");
  backendEnvContent += formatEnvLine("ADMIN_PASSWORD");

  const moduleVars = envVars.filter((v) => !reservedVars.has(v));
  if (moduleVars.length > 0) {
    backendEnvContent += `\n# Required for selected modules\n`;
    for (const v of moduleVars) {
      backendEnvContent += formatEnvLine(v);
    }
  }

  if (optionalEnvVars.length > 0) {
    backendEnvContent += `\n# Optional environment variables\n`;
    for (const v of optionalEnvVars) {
      backendEnvContent += formatEnvLine(v, true);
    }
  }

  if (includeBackend) {
    await fs.ensureDir(path.dirname(path.join(backendDest, ".env.example")));
    await fs.writeFile(path.join(backendDest, ".env.example"), backendEnvContent);
  }
  await fs.writeFile(path.join(targetDir, ".env.example"), backendEnvContent);

  if (await fs.pathExists(path.join(targetDir, "frontend"))) {
    const frontendEnvExample = [
      `# StoreBlocks Frontend Environment Variables for ${choices.projectName}`,
      `# Copy to frontend/.env.local. Only NEXT_PUBLIC_* values belong here (no secrets).`,
      `NEXT_PUBLIC_API_URL=http://localhost:4000`,
      `NEXT_PUBLIC_SITE_URL=http://localhost:3000`,
      ""
    ].join("\n");
    await fs.writeFile(path.join(targetDir, "frontend", ".env.example"), frontendEnvExample);

    // 6a. Write images.remotePatterns tailored to the chosen storage provider
    const nextConfigPath = path.join(targetDir, "frontend", "next.config.ts");
    if (await fs.pathExists(nextConfigPath)) {
      const patterns: Array<{ protocol: "http" | "https"; hostname: string; port?: string }> = [
        { protocol: "http", hostname: "localhost", port: "4000" }
      ];
      for (const host of plan.imageHosts) {
        if (!patterns.some((p) => p.hostname === host)) {
          patterns.push({ protocol: "https", hostname: host });
        }
      }
      if (choices.storage === "s3" && patterns.length === 1) {
        patterns.push({ protocol: "https", hostname: "**.amazonaws.com" });
      }
      const formattedPatterns = patterns
        .map((p) =>
          p.port
            ? `      { protocol: "${p.protocol}", hostname: "${p.hostname}", port: "${p.port}" }`
            : `      { protocol: "${p.protocol}", hostname: "${p.hostname}" }`
        )
        .join(",\n");

      const nextConfigContent = [
        `import type { NextConfig } from "next";`,
        ``,
        `const nextConfig: NextConfig = {`,
        `  reactStrictMode: true,`,
        `  images: {`,
        `    remotePatterns: [`,
        formattedPatterns,
        `    ]`,
        `  }`,
        `};`,
        ``,
        `export default nextConfig;`,
        ``
      ].join("\n");
      await fs.writeFile(nextConfigPath, nextConfigContent);
    }
  }

  // 6b. Generate docker-compose.yml for local infrastructure
  const dockerComposeContent = buildDockerCompose(choices.projectName, choices.database, choices.storage);
  await fs.writeFile(path.join(targetDir, "docker-compose.yml"), dockerComposeContent);

  // 6c. Connect the storefront to the API automatically (no secrets: this is a public URL)
  if (await fs.pathExists(path.join(targetDir, "frontend"))) {
    await fs.writeFile(
      path.join(targetDir, "frontend", ".env.local"),
      "# Public API address used by the storefront. Change it when you deploy the backend.\nNEXT_PUBLIC_API_URL=http://localhost:4000\n"
    );
  }

  // 6d. Generate README.md describing this store (variable names only, never values)
  await fs.writeFile(
    path.join(targetDir, "README.md"),
    buildStoreReadme({
      projectName: choices.projectName,
      layout: choices.layout,
      theme: choices.theme,
      database: choices.database,
      storage: choices.storage,
      payments: choices.payments,
      features: choices.features,
      modules: routableModules,
      envVars,
      optionalEnvVars
    })
  );

  // 7. Generate root package.json for workspaces
  const pgScripts =
    choices.database === "postgresql"
      ? {
          "db:generate": "npm --workspace=backend run db:generate",
          "db:migrate": "npm --workspace=backend run db:migrate",
          "db:studio": "npm --workspace=backend run db:studio"
        }
      : {};

  const workspaces = [
    ...(includeBackend ? ["backend"] : []),
    ...(includeFrontend ? ["frontend"] : [])
  ];
  const rootPackageJson = {
    name: choices.projectName,
    version: "0.1.0",
    private: true,
    workspaces,
    scripts: {
      dev: "npm run dev --workspaces --if-present",
      build: "npm run build --workspaces --if-present",
      "dev:backend": "npm --workspace=backend run dev",
      "dev:frontend": "npm --workspace=frontend run dev",
      "db:up": "docker compose up -d",
      "db:down": "docker compose down",
      ...pgScripts,
      "seed:admin": "npm --workspace=backend run seed:admin",
      "seed:demo": "npm --workspace=backend run seed:demo",
      "doctor": "npx create-storeblocks doctor"
    }
  };

  await fs.writeJson(path.join(targetDir, "package.json"), rootPackageJson, { spaces: 2 });

  // 8. Merge dependencies into backend/package.json
  const backendPkgPath = path.join(backendDest, "package.json");
  if (await fs.pathExists(backendPkgPath)) {
    const backendPkg = await fs.readJson(backendPkgPath);
    backendPkg.dependencies = {
      ...backendPkg.dependencies,
      ...dependencies
    };
    backendPkg.devDependencies = {
      ...backendPkg.devDependencies,
      ...devDependencies
    };
    if (choices.database === "postgresql") {
      backendPkg.scripts = {
        ...backendPkg.scripts,
        "db:generate": "drizzle-kit generate --config=src/db/postgresql/drizzle.config.ts",
        "db:migrate": "drizzle-kit migrate --config=src/db/postgresql/drizzle.config.ts",
        "db:studio": "drizzle-kit studio --config=src/db/postgresql/drizzle.config.ts"
      };
    }
    await fs.writeJson(backendPkgPath, backendPkg, { spaces: 2 });
  }

  // 8b. Generate deployment configs (Vercel for frontend, Render Blueprint for backend)
  if (await fs.pathExists(path.join(targetDir, "frontend"))) {
    await fs.writeJson(
      path.join(targetDir, "frontend", "vercel.json"),
      {
        $schema: "https://openapi.vercel.sh/vercel.json",
        framework: "nextjs",
        installCommand: "npm install",
        buildCommand: "npm run build"
      },
      { spaces: 2 }
    );
  }

  const safeServiceName =
    choices.projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-") || "storeblocks";
  const renderYaml = [
    `# Render Blueprint for ${choices.projectName} backend API`,
    `# Docs: https://render.com/docs/blueprint-spec`,
    `services:`,
    `  - type: web`,
    `    name: ${safeServiceName}-api`,
    `    runtime: node`,
    `    rootDir: backend`,
    `    plan: starter`,
    `    buildCommand: npm install && npm run build`,
    `    startCommand: npm start`,
    `    healthCheckPath: /api/health`,
    `    envVars:`,
    `      - key: NODE_ENV`,
    `        value: production`,
    `      - key: PORT`,
    `        value: 4000`,
    `      - key: ${choices.database === "mongodb" ? "MONGODB_URI" : "DATABASE_URL"}`,
    `        sync: false`,
    `      - key: JWT_ACCESS_SECRET`,
    `        generateValue: true`,
    `      - key: JWT_REFRESH_SECRET`,
    `        generateValue: true`,
    `      - key: FRONTEND_URL`,
    `        sync: false`,
    `      - key: API_URL`,
    `        sync: false`,
    ""
  ].join("\n");
  await fs.writeFile(path.join(targetDir, "render.yaml"), renderYaml);

  // 9. Write .gitignore (always before optional git init)
  await fs.writeFile(
    path.join(targetDir, ".gitignore"),
    [
      "node_modules",
      ".next",
      "dist",
      ".env",
      ".env.local",
      ".env*.local",
      "!.env.example",
      "*.log",
      ".DS_Store",
      ""
    ].join("\n")
  );

  // 10. Initialize git repository
  try {
    await execa("git", ["init"], { cwd: targetDir });
    await execa("git", ["add", "."], { cwd: targetDir });
    await execa("git", ["commit", "-m", "chore: initial scaffold from create-storeblocks"], {
      cwd: targetDir
    });
  } catch {
    // Git init is optional/best-effort
  }
}

const LAYOUT_LABELS: Record<Layout, string> = {
  fashion: "Fashion & apparel",
  electronics: "Electronics & gadgets",
  grocery: "Grocery & daily essentials",
  cosmetics: "Beauty & cosmetics",
  medicine: "Medicine & pharmacy",
  organic: "Organic & natural food",
  honey: "Honey & bee products",
  "khejur-gur": "Bengali date-palm jaggery",
  "dry-fruits": "Dry fruits, nuts & dates",
  "honey-landing": "Single-product honey landing page",
  "gur-bundle": "Two-product Bangla landing page",
  "fashion-landing": "Single-product fashion landing page",
  "grocery-landing": "Single-product grocery landing page",
  "cosmetics-landing": "Single-product beauty landing page",
  "medicine-landing": "Single-product pharmacy landing page",
  "organic-landing": "Single-product organic food landing page",
  "dry-fruits-landing": "Single-product dry fruits landing page",
  "electronics-landing": "Single-product electronics landing page",
  "general-landing": "Single-product general store landing page",
  general: "General store",
  landing: "Single-product landing"
};

const PAYMENT_LABELS: Record<string, string> = {
  cod: "Cash on delivery",
  sslcommerz: "SSLCommerz",
  stripe: "Stripe"
};

/** Generates a tailored docker-compose.yml file based on chosen database and storage provider */
function buildDockerCompose(projectName: string, database: "mongodb" | "postgresql", storage: string): string {
  const isMongo = database === "mongodb";
  const isS3 = storage === "s3";
  const safeName = path.basename(projectName).toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "storeblocks";

  const lines: string[] = [
    `# StoreBlocks Docker Compose Configuration for ${projectName}`,
    `# Run with: docker compose up -d`,
    `services:`
  ];

  if (isMongo) {
    lines.push(
      `  mongodb:`,
      `    image: mongo:7.0`,
      `    container_name: ${safeName}-mongodb`,
      `    restart: always`,
      `    ports:`,
      `      - "27017:27017"`,
      `    environment:`,
      `      MONGO_INITDB_DATABASE: storeblocks`,
      `    volumes:`,
      `      - mongo_data:/data/db`
    );
  } else {
    lines.push(
      `  postgres:`,
      `    image: postgres:16-alpine`,
      `    container_name: ${safeName}-postgres`,
      `    restart: always`,
      `    ports:`,
      `      - "5432:5432"`,
      `    environment:`,
      `      POSTGRES_USER: storeblocks`,
      `      POSTGRES_PASSWORD: storeblocks_password`,
      `      POSTGRES_DB: storeblocks`,
      `    volumes:`,
      `      - postgres_data:/var/lib/postgresql/data`
    );
  }

  if (isS3) {
    lines.push(
      ``,
      `  minio:`,
      `    image: minio/minio:latest`,
      `    container_name: ${safeName}-minio`,
      `    restart: always`,
      `    command: server /data --console-address ":9001"`,
      `    ports:`,
      `      - "9000:9000"`,
      `      - "9001:9001"`,
      `    environment:`,
      `      MINIO_ROOT_USER: minioadmin`,
      `      MINIO_ROOT_PASSWORD: minioadminpassword`,
      `    volumes:`,
      `      - minio_data:/data`
    );
  }

  lines.push(``, `volumes:`);
  if (isMongo) {
    lines.push(`  mongo_data:`);
  } else {
    lines.push(`  postgres_data:`);
  }
  if (isS3) {
    lines.push(`  minio_data:`);
  }

  return lines.join("\n") + "\n";
}

/** Builds the README for a generated store. Environment variable names are listed; values never are. */
function buildStoreReadme(info: {
  projectName: string;
  layout: Layout;
  theme: string;
  database: string;
  storage: string;
  payments: string[];
  features: string[];
  modules: string[];
  envVars: string[];
  optionalEnvVars: string[];
}): string {
  const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- None");
  const envRequired = info.envVars.filter((v) => !["NODE_ENV", "PORT", "FRONTEND_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"].includes(v));
  const payments = info.payments.map((p) => PAYMENT_LABELS[p] ?? p);
  const databaseLabel = info.database === "mongodb" ? "MongoDB (Mongoose)" : "PostgreSQL (Drizzle ORM)";

  return `# ${info.projectName}

A modular e-commerce store generated by [create-storeblocks](https://github.com/storeblocks). It contains a backend API and a storefront with an admin dashboard.

## Store setup

| Setting | Choice |
| --- | --- |
| Store type | ${LAYOUT_LABELS[info.layout] ?? info.layout} |
| Design theme | ${info.theme} |
| Database | ${databaseLabel} |
| Media storage | ${info.storage} |
| Payments | ${payments.join(", ") || "None"} |

## Features installed

${list(info.features)}

## Backend modules

${list(info.modules)}

## Folder structure

\`\`\`
${info.projectName}/
├── backend/        API server (Express, ${databaseLabel})
├── frontend/       Storefront and admin dashboard (Next.js)
├── docker-compose.yml Containerized database configuration
├── store.config.json  Store configuration descriptor
├── .env.example    Environment variable template
└── README.md
\`\`\`

## Get started

1. Install dependencies from the project root:

   \`\`\`bash
   npm install
   \`\`\`

2. Create your environment configuration:

   \`\`\`bash
   cp .env.example .env
   cp .env.example backend/.env
   \`\`\`

3. Start your local database with Docker:

   \`\`\`bash
   npm run db:up
   # Or directly: docker compose up -d
   \`\`\`

4. Verify your environment & connections with Doctor:

   \`\`\`bash
   npm run doctor
   \`\`\`

5. Seed initial admin and demo catalog data:

   \`\`\`bash
   npm run seed:admin
   npm run seed:demo
   \`\`\`

6. Run the backend and storefront together:

   \`\`\`bash
   npm run dev
   \`\`\`

   - API: http://localhost:4000
   - Storefront: http://localhost:3000
   - Admin dashboard: http://localhost:3000/admin

### Backend only

To run only the API, for example when it is hosted separately:

\`\`\`bash
npm --workspace=backend run dev
\`\`\`

The storefront reads its API address from \`frontend/.env.local\` (\`NEXT_PUBLIC_API_URL\`). Change it when you deploy the backend.

## Environment variables

Set these in \`backend/.env\`. The names below are listed for reference; the values are never written to this file.

### Required

${list(envRequired)}

### Optional

${list(info.optionalEnvVars)}

## Admin roles

The admin dashboard is the same for every store theme. Each role sees only the features it needs:

| Role | Access |
| --- | --- |
| Owner | Everything, including settings |
| Manager | Products, categories, orders, customers, coupons, reviews |
| Staff | Overview, orders, customers, reviews |

Authentication and role enforcement are connected through the auth module. The role switcher in the dashboard is for previewing the layout.

## First run

A new store has no products. Add your first product in the admin dashboard, and it appears on the storefront automatically.

## Documentation

See the StoreBlocks documentation at \`/docs\` in the storefront, or the \`docs/\` folder of the StoreBlocks repository.
`;
}

/** Template-only files that are never copied into a generated module folder. */
const TEMPLATE_ONLY = new Set(["module.json", "README.md", ".DS_Store"]);

/** Copies the top-level source files of a template folder (no subfolders) into dest. */
async function copyModuleSources(src: string, dest: string): Promise<void> {
  if (!(await fs.pathExists(src))) return;
  await fs.ensureDir(dest);
  for (const entry of await fs.readdir(src, { withFileTypes: true })) {
    if (!entry.isFile() || TEMPLATE_ONLY.has(entry.name)) continue;
    await fs.copy(path.join(src, entry.name), path.join(dest, entry.name));
  }
}

function toCamel(value: string): string {
  return value.replace(/[-_](\w)/g, (_m, c: string) => c.toUpperCase());
}
