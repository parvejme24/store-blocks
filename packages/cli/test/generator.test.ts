import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import fs from "fs-extra";
import { resolvePlan } from "../src/resolver.js";
import { generateProject } from "../src/generator.js";
import type { UserChoices } from "../src/types.js";

const TEMPLATES_DIR = path.resolve(import.meta.dirname, "../../../templates");
const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.remove(dir);
  }
});

describe("StoreBlocks CLI Generator", () => {
  it("generates a MongoDB + Cloudinary + COD project with no PostgreSQL or unselected adapter code", async () => {
    const targetDir = await makeTempDir("sb-gen-mongo-");
    const choices: UserChoices = {
      projectName: "mongo-shop",
      targetDir,
      features: ["products", "categories", "orders", "users", "auth", "settings"],
      database: "mongodb",
      storage: "cloudinary",
      payments: ["cod"],
      layout: "fashion",
      theme: "minimal",
      packageManager: "npm"
    };

    const plan = resolvePlan(choices, TEMPLATES_DIR);
    await generateProject(plan, TEMPLATES_DIR);

    // Config & env examples
    const config = await fs.readJson(path.join(targetDir, "store.config.json"));
    assert.equal(config.database, "mongodb");
    assert.equal(config.storage, "cloudinary");
    assert.deepEqual(config.payments, ["cod"]);

    assert.equal(await fs.pathExists(path.join(targetDir, "backend", ".env.example")), true);
    assert.equal(await fs.pathExists(path.join(targetDir, "frontend", ".env.example")), true);

    const backendEnv = await fs.readFile(path.join(targetDir, "backend", ".env.example"), "utf-8");
    assert.match(backendEnv, /MONGODB_URI=/);
    assert.doesNotMatch(backendEnv, /DATABASE_URL=/);
    assert.doesNotMatch(backendEnv, /NEXT_PUBLIC_/);

    const frontendEnv = await fs.readFile(path.join(targetDir, "frontend", ".env.example"), "utf-8");
    assert.match(frontendEnv, /NEXT_PUBLIC_API_URL=/);
    assert.doesNotMatch(frontendEnv, /JWT_ACCESS_SECRET/);
    assert.doesNotMatch(frontendEnv, /MONGODB_URI/);

    // Only MongoDB database files exist
    assert.equal(await fs.pathExists(path.join(targetDir, "backend", "src", "db", "mongodb")), true);
    assert.equal(await fs.pathExists(path.join(targetDir, "backend", "src", "db", "postgresql")), false);

    // No PostgreSQL dependencies leaked into backend/package.json
    const backendPkg = await fs.readJson(path.join(targetDir, "backend", "package.json"));
    assert.equal("drizzle-orm" in (backendPkg.dependencies || {}), false);
    assert.equal("db:migrate" in (backendPkg.scripts || {}), false);

    // No wildcard remotePatterns in next.config.ts
    const nextConfig = await fs.readFile(path.join(targetDir, "frontend", "next.config.ts"), "utf-8");
    assert.doesNotMatch(nextConfig, /hostname: "\*\*"/);

    // Deployment configs & .gitignore rules
    assert.equal(await fs.pathExists(path.join(targetDir, "frontend", "vercel.json")), true);
    const renderYaml = await fs.readFile(path.join(targetDir, "render.yaml"), "utf-8");
    assert.match(renderYaml, /healthCheckPath: \/api\/health/);
    assert.match(renderYaml, /key: MONGODB_URI/);

    const gitignore = await fs.readFile(path.join(targetDir, ".gitignore"), "utf-8");
    assert.match(gitignore, /\.env\.local/);
    assert.match(gitignore, /!\.env\.example/);
  });

  it("generates a PostgreSQL + S3 + Stripe/SSLCommerz project with Drizzle scripts and no MongoDB base", async () => {
    const targetDir = await makeTempDir("sb-gen-pg-");
    const choices: UserChoices = {
      projectName: "pg-shop",
      targetDir,
      features: ["products", "categories", "orders", "users", "auth", "settings", "cart"],
      database: "postgresql",
      storage: "s3",
      payments: ["stripe", "sslcommerz"],
      layout: "electronics",
      theme: "bold",
      packageManager: "npm"
    };

    const plan = resolvePlan(choices, TEMPLATES_DIR);
    await generateProject(plan, TEMPLATES_DIR);

    // Only PostgreSQL database base exists
    assert.equal(await fs.pathExists(path.join(targetDir, "backend", "src", "db", "postgresql")), true);
    assert.equal(await fs.pathExists(path.join(targetDir, "backend", "src", "db", "mongodb")), false);

    // Root & backend package.json have Drizzle scripts
    const rootPkg = await fs.readJson(path.join(targetDir, "package.json"));
    assert.ok(rootPkg.scripts["db:generate"]);
    assert.ok(rootPkg.scripts["db:migrate"]);
    assert.ok(rootPkg.scripts["db:studio"]);

    const backendPkg = await fs.readJson(path.join(targetDir, "backend", "package.json"));
    assert.ok(backendPkg.scripts["db:generate"]);
    assert.ok(backendPkg.scripts["db:migrate"]);
    assert.ok(backendPkg.scripts["db:studio"]);
    assert.ok(backendPkg.dependencies["drizzle-orm"]);

    // backend/.env.example contains PostgreSQL + S3 + payment keys
    const backendEnv = await fs.readFile(path.join(targetDir, "backend", ".env.example"), "utf-8");
    assert.match(backendEnv, /DATABASE_URL=/);
    assert.match(backendEnv, /S3_BUCKET=/);
    assert.match(backendEnv, /STRIPE_SECRET_KEY=/);
    assert.match(backendEnv, /SSLCOMMERZ_STORE_ID=/);
    assert.doesNotMatch(backendEnv, /MONGODB_URI=/);
  });

  it("generates a landing-only site excluding store-only modules", async () => {
    const targetDir = await makeTempDir("sb-gen-landing-");
    const choices: UserChoices = {
      projectName: "honey-lp",
      targetDir,
      siteType: "landing",
      features: ["products", "orders", "users", "auth", "settings", "cart", "wishlist", "brands"],
      database: "mongodb",
      storage: "local",
      payments: ["cod"],
      layout: "honey-landing",
      theme: "elegant",
      packageManager: "npm"
    };

    const plan = resolvePlan(choices, TEMPLATES_DIR);
    assert.equal(plan.allModules.includes("cart"), false);
    assert.equal(plan.allModules.includes("wishlist"), false);
    assert.equal(plan.allModules.includes("brands"), false);

    await generateProject(plan, TEMPLATES_DIR);
    const config = await fs.readJson(path.join(targetDir, "store.config.json"));
    assert.equal(config.siteType, "landing");

    const storefrontConfig = await fs.readFile(
      path.join(targetDir, "frontend", "src", "config", "storefront.ts"),
      "utf-8"
    );
    assert.match(storefrontConfig, /HOME_MODE: "landing" \| "store" = "landing"/);
  });

  it("supports --only backend generation without frontend directory", async () => {
    const targetDir = await makeTempDir("sb-gen-backend-only-");
    const choices: UserChoices = {
      projectName: "api-only",
      targetDir,
      siteType: "store",
      only: "backend",
      features: ["products", "categories", "orders", "users", "auth", "settings"],
      database: "mongodb",
      storage: "local",
      payments: ["cod"],
      layout: "general",
      theme: "minimal",
      packageManager: "npm"
    };

    const plan = resolvePlan(choices, TEMPLATES_DIR);
    await generateProject(plan, TEMPLATES_DIR);

    assert.equal(await fs.pathExists(path.join(targetDir, "backend")), true);
    assert.equal(await fs.pathExists(path.join(targetDir, "frontend")), false);
    const rootPkg = await fs.readJson(path.join(targetDir, "package.json"));
    assert.deepEqual(rootPkg.workspaces, ["backend"]);
  });
});
