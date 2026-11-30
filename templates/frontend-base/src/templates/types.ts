import type { ComponentType } from "react";
import type { LandingContent } from "@/lib/landing-content.schema";

/** Semantic colour tokens a template can override. Values are HSL channels, e.g. "265 90% 66%". */
export type TokenName =
  | "background"
  | "foreground"
  | "card"
  | "primary"
  | "primary-foreground"
  | "muted"
  | "muted-foreground"
  | "accent"
  | "border";

export type TemplateProduct = {
  id: string;
  name: string;
  slug: string;
  priceMinor: number;
  compareAtPriceMinor?: number | null;
  currency: string;
  category?: string;
  stock?: number;
  rating?: number;
  imageUrl?: string;
  imageAlt?: string;
};

/** A picture with text, used by hero slides, promo banners and category tiles. */
export type DemoBanner = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  cta?: string;
  image: string;
};

/**
 * Demo content for one theme, stored in src/templates/<id>/demo.json.
 * Store owners can edit the JSON to change the home page without touching code.
 * Images are Unsplash photos; replace them with your own product photography.
 */
export type ThemeDemo = {
  locale?: "en" | "bn";
  /** Short line in the top bar, e.g. "Free delivery on orders over ৳2,000". */
  announcement: string;
  hero: DemoBanner;
  /** Two smaller banners shown beside or below the hero. */
  sidePromos: DemoBanner[];
  categories: DemoBanner[];
  /** Wide banners in the middle of the page. */
  promos: DemoBanner[];
  brands: string[];
  testimonials: { quote: string; name: string; location: string }[];
  products: TemplateProduct[];
};

/** Visual personality of a theme's home page. Sections are shared; these switch their look. */
export type HomeStyle = {
  /** "split": hero plus two side promos. "full": wide hero with promos below. */
  hero: "split" | "full";
  /** Heading font. "serif" suits fashion and beauty. */
  font: "sans" | "serif";
  /** Corner style for cards and banners. */
  corners: "rounded" | "soft" | "square";
  /** Category tiles: picture cards or round avatars. */
  categories: "cards" | "circles";
};

export type TemplateHomeProps = {
  products: TemplateProduct[];
  /** Link target for "shop" buttons. Keeps links inside the theme's own site. */
  shopHref: string;
};

export type StoreTemplate = {
  kind?: "store" | "landing";
  id: string;
  name: string;
  tagline: string;
  /** Short description shown in the gallery. */
  description: string;
  /** Business category shown on the StoreBlocks landing page, e.g. "Grocery & daily essentials". */
  category: string;
  /** Value for `create-storeblocks --layout`, e.g. "grocery". */
  cliLayout: string;
  /** Square logo mark shown beside the store name, e.g. "/store-logos/<id>.svg". */
  logo?: string;
  /** Optional preview image at public/themes/<id>.webp, 1600 x 1000 px (16:10). Without it, the card shows the category name. */
  thumbnail?: string;
  tokens: Record<TokenName, string>;
  /** Demo products shown when the API returns none, so the template always looks complete. */
  samples: TemplateProduct[];
  /** Demo content for the home page, header and footer. */
  demo: ThemeDemo;
  /** Landing pages only: editable content used until the owner saves their own. */
  landingDefaults?: LandingContent;
  /** Home page body, rendered between the shared header and footer. */
  Home: ComponentType<TemplateHomeProps>;
};
