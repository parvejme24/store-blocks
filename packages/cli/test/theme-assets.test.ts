import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "fs-extra";
import { pruneRegistry, pruneThemeAssets, templateClosure, templateCopyFilter } from "../src/theme-assets.js";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "storeblocks-theme-"));
after(() => fs.removeSync(root));

/** A small frontend: honey-landing builds on honey; fashion is unrelated; the app uses one shared image. */
async function fixture(name: string) {
  const dir = path.join(root, name);
  const files: Record<string, string> = {
    "src/templates/registry.ts": `import { fashionTemplate } from "./fashion";\nimport { honeyTemplate } from "./honey";\nimport { honeyLandingTemplate } from "./honey-landing";\nimport type { StoreTemplate } from "./types";\nexport const STORE_TEMPLATES: StoreTemplate[] = [fashionTemplate, honeyTemplate, honeyLandingTemplate];\n`,
    "src/templates/types.ts": "export type StoreTemplate = { id: string };\n",
    "src/templates/honey/index.tsx": `export const honeyTemplate = { id: "honey", hero: "/ai/honey/hero.jpg" };\n`,
    "src/templates/honey/demo.json": `{ "image": "/ai/honey/jar.webp" }\n`,
    "src/templates/honey-landing/index.tsx": `import { honeyTemplate } from "../honey";\nimport type { StoreTemplate } from "../types";\nexport const honeyLandingTemplate = { ...honeyTemplate, id: "honey-landing", thumbnail: "/themes/honey-landing.jpg", logo: "/landing-logos/honey-landing.svg" };\n`,
    "src/templates/fashion/index.tsx": `export const fashionTemplate = { id: "fashion", hero: "/ai/fashion/hero.jpg", thumbnail: "/themes/fashion.jpg" };\n`,
    "src/app/page.tsx": `export default function Page() { return <img src="/ai/landing/shared.png" alt="" />; }\n`,
    "public/ai/honey/hero.jpg": "x", "public/ai/honey/jar.webp": "x", "public/ai/honey/unused.jpg": "x",
    "public/ai/fashion/hero.jpg": "x", "public/ai/landing/shared.png": "x", "public/ai/landing/other.png": "x",
    "public/themes/honey-landing.jpg": "x", "public/themes/fashion.jpg": "x",
    "public/landing-logos/honey-landing.svg": "x", "public/favicon.ico": "x"
  };
  for (const [file, text] of Object.entries(files)) await fs.outputFile(path.join(dir, file), text);
  return dir;
}

const publicFiles = async (dir: string) => {
  const out: string[] = [];
  const walk = async (current: string) => {
    for (const entry of await fs.readdir(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full); else out.push(path.relative(path.join(dir, "public"), full).split(path.sep).join("/"));
    }
  };
  await walk(path.join(dir, "public"));
  return out.sort();
};

describe("Theme assets", () => {
  it("skips installs, build caches and local env files when copying templates", () => {
    for (const name of ["node_modules", ".next", ".turbo", "dist", ".env", ".env.local", "tsconfig.tsbuildinfo", "package-lock.json"]) {
      assert.equal(templateCopyFilter(`/templates/frontend-base/${name}`), false, name);
    }
    for (const name of ["src", "public", "package.json", ".env.example", "next.config.ts"]) {
      assert.equal(templateCopyFilter(`/templates/frontend-base/${name}`), true, name);
    }
  });

  it("follows the templates a template builds on", async () => {
    const dir = await fixture("closure");
    assert.deepEqual((await templateClosure(path.join(dir, "src/templates"), "honey-landing")).sort(), ["honey", "honey-landing"]);
    assert.deepEqual(await templateClosure(path.join(dir, "src/templates"), "fashion"), ["fashion"]);
  });

  it("keeps only the chosen theme's images and images the app itself uses", async () => {
    const dir = await fixture("prune");
    const removed = await pruneThemeAssets(dir, "honey-landing");
    assert.deepEqual(await publicFiles(dir), [
      "ai/honey/hero.jpg", "ai/honey/jar.webp", "ai/landing/shared.png", "favicon.ico",
      "landing-logos/honey-landing.svg", "themes/honey-landing.jpg"
    ]);
    assert.equal(removed, 4);
    assert.equal(await fs.pathExists(path.join(dir, "public/ai/fashion")), false, "empty folders are removed");
  });

  it("lists only the chosen template in the registry", async () => {
    const dir = await fixture("registry");
    const registry = path.join(dir, "src/templates/registry.ts");
    await pruneRegistry(registry, "fashion");
    const text = await fs.readFile(registry, "utf-8");
    assert.match(text, /STORE_TEMPLATES: StoreTemplate\[\] = \[fashionTemplate\]/);
    assert.doesNotMatch(text, /honey/);
    await assert.rejects(pruneRegistry(registry, "missing"), /not registered/);
  });
});
