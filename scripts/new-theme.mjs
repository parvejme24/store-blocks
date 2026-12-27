import path from "node:path";
import fs from "node:fs";

const name = process.argv[2]?.trim().toLowerCase();
if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
  console.error("Usage: npm run new:theme <kebab-case-name>");
  process.exit(1);
}

const themeFile = path.resolve(process.cwd(), "templates/themes", `${name}.css`);
if (fs.existsSync(themeFile)) {
  console.error(`Theme '${name}' already exists at ${themeFile}`);
  process.exit(1);
}

const css = `/* StoreBlocks Theme: ${name} */
:root {
  --background: 0 0% 100%;
  --foreground: 222 47% 11%;
  --card: 0 0% 100%;
  --primary: 222 47% 11%;
  --primary-foreground: 210 40% 98%;
  --muted: 210 40% 96%;
  --muted-foreground: 215 16% 47%;
  --accent: 210 40% 96%;
  --border: 214 32% 91%;
  --radius: 0.75rem;
}

.dark {
  --background: 222 47% 7%;
  --foreground: 210 40% 98%;
  --card: 222 47% 10%;
  --primary: 210 40% 98%;
  --primary-foreground: 222 47% 11%;
  --muted: 217 33% 17%;
  --muted-foreground: 215 20% 65%;
  --accent: 217 33% 17%;
  --border: 217 33% 17%;
}
`;

fs.writeFileSync(themeFile, css);
console.log(`Created theme '${name}' at ${themeFile}`);
