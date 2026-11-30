import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { ManagedProductLanding } from "@/components/store/landing/ManagedLanding";
import { buildLandingDefaults } from "@/lib/landing-defaults";
import type { StoreTemplate, TemplateHomeProps, TokenName } from "./types";

export type LandingSpec = {
  id: string;
  /** Brand name shown in the header, footer and browser tab. */
  name: string;
  /** Square logo mark, e.g. "/landing-logos/<id>.svg". Shown beside the name. */
  logo?: string;
  /** Card image on the StoreBlocks landing page, 16:10, e.g. "/themes/<id>.jpg". */
  thumbnail?: string;
  /** Shown on the StoreBlocks landing page, e.g. "Single-product fashion landing page". */
  category: string;
  tagline: string;
  description: string;
  /** Page copy from the template's content.json. */
  content: ProductLandingCopy;
  /** Sample product ids from the base theme to feature. Defaults to the base theme's first product. */
  productIds?: string[];
  /** Colour overrides. Defaults to the base theme's tokens. */
  tokens?: Record<TokenName, string>;
};

/**
 * Builds a product landing page on top of a store theme. Every landing page shares
 * one layout (ProductLanding: hero, story, features, offer, reviews, FAQ); only the
 * copy, featured products and colours differ.
 */
export function createLandingTemplate(base: StoreTemplate, spec: LandingSpec): StoreTemplate {
  const samples = spec.productIds
    ? spec.productIds.flatMap((id) => base.samples.find((product) => product.id === id) ?? [])
    : base.samples.slice(0, 1);
  const count = samples.length;
  const { content } = spec;

  function Home({ products }: TemplateHomeProps) {
    return <ManagedProductLanding products={products} fallback={content} count={count} />;
  }

  return {
    ...base,
    id: spec.id,
    kind: "landing",
    cliLayout: spec.id,
    name: spec.name,
    category: spec.category,
    tagline: spec.tagline,
    description: spec.description,
    thumbnail: spec.thumbnail ?? base.thumbnail,
    logo: spec.logo,
    demo: {
      ...base.demo,
      hero: { ...base.demo.hero, title: content.title, subtitle: content.intro, image: content.image },
      products: samples,
      categories: base.demo.categories.slice(0, count)
    },
    samples,
    landingDefaults: buildLandingDefaults({
      name: spec.name,
      logoUrl: spec.logo ?? "",
      tagline: spec.tagline,
      page: content,
      products: samples,
      tokens: spec.tokens ?? base.tokens
    }),
    Home
  };
}
