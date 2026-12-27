import path from "node:path";
import fs from "node:fs";

const args = process.argv.slice(2);
const name = args[0]?.trim().toLowerCase();
const typeFlagIdx = args.indexOf("--type");
const type = typeFlagIdx !== -1 ? args[typeFlagIdx + 1] || "feature" : "feature";

if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
  console.error("Usage: npm run new:module <kebab-case-name> -- --type feature|payment|storage");
  process.exit(1);
}

const targetDir = path.resolve(process.cwd(), "templates/modules", name);
if (fs.existsSync(targetDir)) {
  console.error(`Module '${name}' already exists at ${targetDir}`);
  process.exit(1);
}

fs.mkdirSync(path.join(targetDir, "db/mongodb"), { recursive: true });
fs.mkdirSync(path.join(targetDir, "db/postgresql"), { recursive: true });

const label = name
  .split("-")
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join(" ");

const manifest = {
  name,
  label,
  description: `${label} module for StoreBlocks.`,
  type,
  siteTypes: ["store", "landing"],
  dependsOn: [],
  uses: [],
  env: [],
  variants: {
    db: {
      mongodb: { path: "db/mongodb", dependencies: { mongoose: "^8" } },
      postgresql: {
        path: "db/postgresql",
        dependencies: { "drizzle-orm": "~0.36", pg: "^8" },
        devDependencies: { "drizzle-kit": "~0.30", "@types/pg": "^8" }
      }
    }
  },
  since: "0.1.0"
};

fs.writeFileSync(path.join(targetDir, "module.json"), JSON.stringify(manifest, null, 2) + "\n");
fs.writeFileSync(path.join(targetDir, "index.ts"), `export {};\n`);
fs.writeFileSync(
  path.join(targetDir, `${name}.validation.ts`),
  `import { z } from "zod";\n\nexport const ${name.replace(/-/g, "")}Schema = z.object({ id: z.string() });\n`
);
fs.writeFileSync(
  path.join(targetDir, "db/mongodb", `${name}.model.ts`),
  `// Mongoose model for ${name}\nexport {};\n`
);
fs.writeFileSync(
  path.join(targetDir, "db/postgresql", `${name}.schema.ts`),
  `// Drizzle schema for ${name}\nexport {};\n`
);

console.log(`Scaffolded module '${name}' at ${targetDir}`);
console.log("Run 'npm run validate:manifests' after completing module.json.");
