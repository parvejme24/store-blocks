import path from "node:path";
import fs from "fs-extra";

/** Build output, installed packages and local secrets never go into a generated project. */
const SKIPPED_NAMES = new Set(["node_modules", ".next", ".turbo", "dist", ".DS_Store", ".env", ".env.local", "package-lock.json"]);

/** Filter for fs.copy: skips caches, installs and local env files found in the template folders. */
export function templateCopyFilter(source: string): boolean {
  const name = path.basename(source);
  return !SKIPPED_NAMES.has(name) && !name.endsWith(".tsbuildinfo");
}

/** Public folders that hold theme images. Only the chosen theme's files are kept in them. */
const THEME_ASSET_DIRS = ["ai", "themes", "store-logos", "landing-logos"];
const ASSET_PATTERN = /\/(?:ai|themes|store-logos|landing-logos)\/[A-Za-z0-9._/-]+\.(?:jpe?g|png|webp|avif|gif|svg|mp4|webm)/g;
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".json", ".css", ".md", ".mdx"]);

async function listFiles(dir: string): Promise<string[]> {
  if (!(await fs.pathExists(dir))) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : Promise.resolve([full]);
  }));
  return nested.flat();
}

async function assetRefs(files: string[]): Promise<Set<string>> {
  const refs = new Set<string>();
  for (const file of files) {
    if (!SOURCE_EXTENSIONS.has(path.extname(file))) continue;
    const text = await fs.readFile(file, "utf-8");
    for (const match of text.match(ASSET_PATTERN) ?? []) refs.add(match);
  }
  return refs;
}

/** The chosen template plus every template folder it imports from (for example honey-landing uses honey). */
export async function templateClosure(templatesSrc: string, templateId: string): Promise<string[]> {
  const found = new Set<string>();
  const queue = [templateId];
  while (queue.length) {
    const id = queue.shift()!;
    if (found.has(id) || !(await fs.pathExists(path.join(templatesSrc, id)))) continue;
    found.add(id);
    for (const file of await listFiles(path.join(templatesSrc, id))) {
      if (!SOURCE_EXTENSIONS.has(path.extname(file))) continue;
      const text = await fs.readFile(file, "utf-8");
      for (const match of text.matchAll(/from\s+["']\.\.\/([a-z0-9-]+)(?:\/[^"']*)?["']/g)) queue.push(match[1]!);
    }
  }
  return [...found];
}

/**
 * Rewrites src/templates/registry.ts so the generated store lists only its own template: the theme
 * gallery, admin pickers and /themes pages then never point at images that were not copied.
 */
export async function pruneRegistry(registryPath: string, templateId: string): Promise<void> {
  const source = await fs.readFile(registryPath, "utf-8");
  const imports = [...source.matchAll(/import \{ (\w+) \} from "\.\/([a-z0-9-]+)";/g)];
  const chosen = imports.find((match) => match[2] === templateId);
  if (!chosen) throw new Error(`Template "${templateId}" is not registered in ${registryPath}.`);
  const exportName = chosen[1]!;
  await fs.writeFile(registryPath, `import { ${exportName} } from "./${templateId}";
import type { StoreTemplate } from "./types";

/**
 * The storefront template this store was generated with (create-storeblocks --layout).
 * Other templates and their images were left out of the generated project.
 */
export const STORE_TEMPLATES: StoreTemplate[] = [${exportName}];

export const DEFAULT_TEMPLATE = ${exportName};

/** Returns the template with this id, or this store's template if the id is unknown. */
export function getTemplate(id: string | undefined): StoreTemplate {
  return STORE_TEMPLATES.find((template) => template.id === id) ?? DEFAULT_TEMPLATE;
}
`);
}

/**
 * Keeps only the theme images the generated store uses: those referenced by the chosen template
 * (and templates it builds on) and by the rest of the app. Other themes' images are removed.
 * Returns how many files were removed.
 */
export async function pruneThemeAssets(frontendDir: string, templateId: string): Promise<number> {
  const src = path.join(frontendDir, "src");
  const templatesSrc = path.join(src, "templates");
  const closure = await templateClosure(templatesSrc, templateId);

  const appFiles = (await listFiles(src)).filter((file) => !file.startsWith(templatesSrc + path.sep));
  const templateFiles = (await Promise.all(closure.map((id) => listFiles(path.join(templatesSrc, id))))).flat();
  const keep = await assetRefs([...appFiles, ...templateFiles]);

  const publicDir = path.join(frontendDir, "public");
  let removed = 0;
  for (const dir of THEME_ASSET_DIRS) {
    for (const file of await listFiles(path.join(publicDir, dir))) {
      const url = "/" + path.relative(publicDir, file).split(path.sep).join("/");
      if (!keep.has(url)) { await fs.remove(file); removed++; }
    }
    await removeEmptyDirs(path.join(publicDir, dir));
  }
  return removed;
}

async function removeEmptyDirs(dir: string): Promise<void> {
  if (!(await fs.pathExists(dir))) return;
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) await removeEmptyDirs(path.join(dir, entry.name));
  }
  if ((await fs.readdir(dir)).length === 0) await fs.remove(dir);
}
