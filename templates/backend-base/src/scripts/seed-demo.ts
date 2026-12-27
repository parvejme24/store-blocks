import { connectDatabase, disconnectDatabase } from "../db/connection.js";
import { logger } from "../utils/logger.js";
import { categoryRepository } from "../modules/categories/categories.repository.impl.js";
import { createCategorySchema } from "../modules/categories/categories.validation.js";
import { productRepository } from "../modules/products/products.repository.impl.js";
import { createProductSchema } from "../modules/products/products.validation.js";
import { settingsRepository } from "../modules/settings/settings.repository.impl.js";
import { settingsSchema } from "../modules/settings/settings.validation.js";

interface DemoCategory {
  name: string;
  slug: string;
  description: string;
  order: number;
}

interface DemoProduct {
  name: string;
  slug: string;
  description: string;
  priceMinor: number;
  compareAtPriceMinor?: number;
  currency: string;
  sku: string;
  stock: number;
  categorySlug: string;
}

const DEMO_CATEGORIES: DemoCategory[] = [
  {
    name: "Electronics & Gadgets",
    slug: "electronics",
    description: "Cutting-edge gadgets, audio devices, and smart hardware.",
    order: 1
  },
  {
    name: "Fashion & Apparel",
    slug: "fashion",
    description: "Modern apparel, minimal footwear, and versatile accessories.",
    order: 2
  },
  {
    name: "Home & Living",
    slug: "home-living",
    description: "Ceramics, home decor, and contemporary lifestyle accents.",
    order: 3
  },
  {
    name: "Beauty & Cosmetics",
    slug: "beauty",
    description: "Natural organic skincare, wellness serums, and botanical essentials.",
    order: 4
  }
];

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    name: "Wireless Noise-Cancelling Headphones",
    slug: "wireless-noise-cancelling-headphones",
    description: "Studio-grade wireless over-ear headphones with active noise cancellation and 40h battery.",
    priceMinor: 1450000,
    compareAtPriceMinor: 1650000,
    currency: "BDT",
    sku: "ELEC-WNC-01",
    stock: 45,
    categorySlug: "electronics"
  },
  {
    name: "Minimalist Canvas Backpack",
    slug: "minimalist-canvas-backpack",
    description: "Weather-resistant waxed canvas backpack with padded 16-inch laptop compartment.",
    priceMinor: 320000,
    compareAtPriceMinor: 380000,
    currency: "BDT",
    sku: "FASH-MCB-02",
    stock: 80,
    categorySlug: "fashion"
  },
  {
    name: "Organic Cotton Casual T-Shirt",
    slug: "organic-cotton-casual-t-shirt",
    description: "100% GOTS certified organic combed ring-spun cotton everyday crewneck.",
    priceMinor: 125000,
    currency: "BDT",
    sku: "FASH-OCT-03",
    stock: 150,
    categorySlug: "fashion"
  },
  {
    name: "Smart Health Tracking Band",
    slug: "smart-health-tracking-band",
    description: "OLED touch display with 24/7 heart-rate, SpO2, sleep tracking, and 5ATM water resistance.",
    priceMinor: 480000,
    compareAtPriceMinor: 550000,
    currency: "BDT",
    sku: "ELEC-SHT-04",
    stock: 60,
    categorySlug: "electronics"
  },
  {
    name: "Ceramic Artisan Coffee Mug",
    slug: "ceramic-artisan-coffee-mug",
    description: "Handcrafted 350ml ceramic coffee mug with matte reactive glaze and heat-retaining clay.",
    priceMinor: 85000,
    currency: "BDT",
    sku: "HOME-CAC-05",
    stock: 120,
    categorySlug: "home-living"
  },
  {
    name: "Ergonomic Aluminium Laptop Stand",
    slug: "ergonomic-aluminium-laptop-stand",
    description: "Foldable precision-machined aluminium laptop riser with silicone ventilation pads.",
    priceMinor: 290000,
    currency: "BDT",
    sku: "ELEC-ALS-06",
    stock: 35,
    categorySlug: "electronics"
  },
  {
    name: "Botanical Moisturizing Facial Serum",
    slug: "botanical-moisturizing-facial-serum",
    description: "Hyaluronic acid and vitamin C concentrated plant serum for radiant barrier support.",
    priceMinor: 185000,
    compareAtPriceMinor: 220000,
    currency: "BDT",
    sku: "BEAU-BMF-07",
    stock: 95,
    categorySlug: "beauty"
  },
  {
    name: "Premium Scented Soy Candle",
    slug: "premium-scented-soy-candle",
    description: "Natural hand-poured soy wax candle infused with sandalwood, amber, and bergamot.",
    priceMinor: 110000,
    currency: "BDT",
    sku: "HOME-PSC-08",
    stock: 70,
    categorySlug: "home-living"
  }
];

/**
 * Seeds the demo catalogue and settings through the module repositories, so it works with
 * whichever database the project was generated for. Safe to run again: existing categories
 * (by slug) and products (by SKU) are kept, and settings are only filled in while they still
 * hold the defaults, never over an owner's own settings.
 */
async function seedDemo() {
  const categoryIds = new Map<string, string>();
  for (const category of DEMO_CATEGORIES) {
    const existing = await categoryRepository.findBySlug(category.slug);
    const saved = existing ?? await categoryRepository.create(createCategorySchema.parse({ ...category, isActive: true }));
    if (!existing) logger.info({ name: category.name, slug: category.slug }, "Created category");
    categoryIds.set(category.slug, saved.id);
  }

  for (const product of DEMO_PRODUCTS) {
    if (await productRepository.findBySku(product.sku)) continue;
    const categoryId = categoryIds.get(product.categorySlug);
    const { categorySlug: _categorySlug, ...fields } = product;
    await productRepository.create(createProductSchema.parse({ ...fields, compareAtPriceMinor: product.compareAtPriceMinor ?? null, categoryIds: categoryId ? [categoryId] : [], isActive: true }));
    logger.info({ name: product.name, sku: product.sku }, "Created product");
  }

  const settings = await settingsRepository.get();
  const defaultName = settingsSchema.shape.storeName.parse(undefined);
  if (settings.storeName === defaultName) {
    await settingsRepository.update({
      storeName: "StoreBlocks Demo Store",
      storeDescription: "Modular modern e-commerce storefront",
      email: "support@storeblocks.dev",
      phone: "+8801700000000",
      address: "Gulshan-2, Dhaka 1212, Bangladesh",
      currency: "BDT",
      socialLinks: { facebook: "https://facebook.com", instagram: "https://instagram.com" }
    });
    logger.info("Filled in demo store settings");
  }
}

async function main() {
  logger.info("Starting demo dataset seeding...");
  await connectDatabase();

  try {
    await seedDemo();

    console.log("\n==================================================");
    console.log(" Demo Catalog & Settings Seeded Successfully");
    console.log("==================================================");
    console.log(` Categories: ${DEMO_CATEGORIES.length} entries`);
    console.log(` Products:   ${DEMO_PRODUCTS.length} entries`);
    console.log(" Currency:   BDT (Bangladeshi Taka ৳)");
    console.log("==================================================\n");
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  logger.error({ err }, "Demo catalog seeding failed");
  process.exit(1);
});

