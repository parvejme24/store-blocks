import * as p from "@clack/prompts";
import pc from "picocolors";
import path from "node:path";
import { Layout, SiteType, UserChoices } from "./types.js";

export async function runInteractivePrompts(defaultName?: string): Promise<UserChoices> {
  p.intro(pc.bgCyan(pc.black(" StoreBlocks — E-Commerce Project Scaffolder ")));

  const projectName = await p.text({
    message: "What is your project named?",
    placeholder: "my-shop",
    defaultValue: defaultName || "my-shop",
    validate: (value) => {
      if (!value || value.trim().length === 0) return "Project name cannot be empty.";
      if (!/^[a-z0-9-_]+$/i.test(value.trim())) {
        return "Project name can only contain letters, numbers, hyphens, and underscores.";
      }
      return undefined;
    }
  });

  if (p.isCancel(projectName)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const siteType = await p.select({
    message: "What are you building?",
    options: [
      { value: "store", label: "Full e-commerce store", hint: "Catalogue, cart, checkout, customer accounts & full admin" },
      { value: "landing", label: "Landing page only", hint: "Single/bundle product page with inline order form & landing admin" }
    ]
  });

  if (p.isCancel(siteType)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const isLanding = siteType === "landing";

  const database = await p.select({
    message: "Which database do you want to use?",
    options: [
      { value: "mongodb", label: "MongoDB", hint: "Mongoose ODM (Atlas or local replica set)" },
      { value: "postgresql", label: "PostgreSQL", hint: "Drizzle ORM + typed migrations" }
    ]
  });

  if (p.isCancel(database)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const features = isLanding
    ? []
    : await p.multiselect({
        message: "Select additional features to install:",
        options: [
          { value: "cart", label: "Cart", hint: "Guest cart tokens & user synchronization" },
          { value: "coupons", label: "Discount Coupons", hint: "Percentage & fixed promo codes" },
          { value: "reviews", label: "Product Reviews", hint: "Customer ratings & admin approval" },
          { value: "brands", label: "Brands & Manufacturers", hint: "Brand directory & filtering" },
          { value: "wishlist", label: "Wishlist", hint: "Customer saved items & toggle" },
          { value: "shipping", label: "Custom Shipping Rates", hint: "Configurable delivery zones & rules" }
        ],
        required: false
      });

  if (p.isCancel(features)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const storage = await p.select({
    message: "Which media storage provider do you want to use?",
    options: [
      { value: "cloudinary", label: "Cloudinary", hint: "Hosted images with on-the-fly transformations" },
      { value: "s3", label: "AWS S3 / S3-compatible", hint: "AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces" },
      { value: "local", label: "Local disk", hint: "Development and single-server deployments" }
    ]
  });

  if (p.isCancel(storage)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const payments = await p.multiselect({
    message: "Which payment gateways do you want to enable?",
    options: [
      { value: "cod", label: "Cash on Delivery", hint: "Pay upon physical delivery" },
      { value: "sslcommerz", label: "SSLCommerz", hint: "Cards, bKash, Nagad, Rocket (Bangladesh)" },
      { value: "stripe", label: "Stripe", hint: "Global Cards, Apple Pay, Google Pay" }
    ],
    required: true
  });

  if (p.isCancel(payments)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const layout = await p.select({
    message: "Select a storefront layout for your product type:",
    options: [
      { value: "fashion", label: "Fashion & Apparel", hint: "Image galleries, size/color variant swatches" },
      { value: "electronics", label: "Electronics & Gadgets", hint: "Tech specs, comparison tables" },
      { value: "grocery", label: "Grocery & Daily Essentials", hint: "Delivery slots, aisle shortcuts, fresh grid" },
      { value: "cosmetics", label: "Beauty & Skincare", hint: "Concern-based shopping, bestsellers, routines" },
      { value: "medicine", label: "Medicine & Pharmacy", hint: "Health-need categories, search, prescription band" },
      { value: "organic", label: "Organic & Natural Food", hint: "Farm-origin hero, pantry categories, story band" },
      { value: "honey", label: "Honey & Bee Products", hint: "Amber palette, honey varieties and gift sets" },
      { value: "khejur-gur", label: "Date-Palm Jaggery (Bangla)", hint: "Bengali content, patali and seasonal pantry" },
      { value: "dry-fruits", label: "Dry Fruits, Nuts & Dates", hint: "Orchard palette, snack collections and gift boxes" },
      { value: "general", label: "General Store", hint: "Bold hero and clean product grid for any catalogue" },
      { value: "honey-landing", label: "Single-Product Honey Landing", hint: "Product story, quantity and checkout" },
      { value: "gur-bundle", label: "Two-Product Bangla Landing", hint: "Two jaggery products, independent quantities and checkout" },
      { value: "fashion-landing", label: "Fashion Landing", hint: "Linen shirt story, quantity and checkout" },
      { value: "grocery-landing", label: "Grocery Landing", hint: "Basmati rice story, quantity and checkout" },
      { value: "cosmetics-landing", label: "Beauty Landing", hint: "Serum story, quantity and checkout" },
      { value: "medicine-landing", label: "Pharmacy Landing", hint: "First aid kit story, quantity and checkout" },
      { value: "organic-landing", label: "Organic Food Landing", hint: "Mustard oil story, quantity and checkout" },
      { value: "dry-fruits-landing", label: "Dry Fruits Landing", hint: "Gift box story, quantity and checkout" },
      { value: "electronics-landing", label: "Electronics Landing", hint: "Headphones story, quantity and checkout" },
      { value: "general-landing", label: "General Store Landing", hint: "Backpack story, quantity and checkout" },
      { value: "landing", label: "Single-Product Landing", hint: "Focused honey product landing page" }
    ]
  });

  if (p.isCancel(layout)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const theme = await p.select({
    message: "Select a design theme:",
    options: [
      { value: "minimal", label: "Minimal", hint: "Clean typography, neutral monochrome accents" },
      { value: "bold", label: "Bold", hint: "Vibrant accents, high contrast typography" },
      { value: "elegant", label: "Elegant", hint: "Warm tones, serif headings, subtle borders" }
    ]
  });

  if (p.isCancel(theme)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const packageManager = await p.select({
    message: "Which package manager will you use?",
    options: [
      { value: "npm", label: "npm", hint: "Default Node.js package manager" },
      { value: "pnpm", label: "pnpm", hint: "Fast, disk-space efficient" },
      { value: "yarn", label: "yarn", hint: "Classic or Berry workspaces" }
    ]
  });

  if (p.isCancel(packageManager)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }

  const targetDir = path.resolve(process.cwd(), projectName as string);

  return {
    projectName: projectName as string,
    targetDir,
    siteType: siteType as SiteType,
    features: isLanding
      ? ["products", "orders", "users", "auth", "settings"]
      : [
          "products",
          "categories",
          "orders",
          "users",
          "auth",
          "settings",
          ...((features as string[]) || [])
        ],
    database: database as "mongodb" | "postgresql",
    storage: storage as "cloudinary" | "s3" | "local",
    payments: payments as string[],
    layout: layout as Layout,
    theme: theme as any,
    packageManager: (packageManager as "npm" | "pnpm" | "yarn") || "npm"
  };
}

