/** Store types. Each maps to a storefront template id in the generated frontend. */
export const LAYOUTS = ["fashion", "electronics", "grocery", "cosmetics", "medicine", "organic", "honey", "khejur-gur", "dry-fruits", "honey-landing", "gur-bundle", "fashion-landing", "grocery-landing", "cosmetics-landing", "medicine-landing", "organic-landing", "dry-fruits-landing", "electronics-landing", "general-landing", "general", "landing"] as const;
export type Layout = (typeof LAYOUTS)[number];

export function isLayout(value: unknown): value is Layout {
  return typeof value === "string" && (LAYOUTS as readonly string[]).includes(value);
}

export type SiteType = "store" | "landing";
export type OnlyApp = "frontend" | "backend";

export interface UserChoices {
  projectName: string;
  targetDir: string;
  siteType?: SiteType;
  only?: OnlyApp;
  features: string[];
  database: "mongodb" | "postgresql";
  storage: "cloudinary" | "s3" | "local";
  payments: Array<"cod" | "sslcommerz" | "stripe" | string>;
  layout: Layout;
  theme: "minimal" | "bold" | "elegant";
  packageManager: "npm" | "pnpm" | "yarn";
}

export interface StoreConfig {
  name: string;
  siteType: SiteType;
  database: "mongodb" | "postgresql";
  storage: "cloudinary" | "s3" | "local";
  payments: string[];
  layout: string;
  theme: string;
  modules: string[];
  createdAt: string;
}

export interface GenerationPlan {
  choices: UserChoices;
  allModules: string[];
  envVars: string[];
  optionalEnvVars: string[];
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  imageHosts: string[];
}

