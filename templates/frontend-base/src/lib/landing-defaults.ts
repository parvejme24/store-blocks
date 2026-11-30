import { STORE_CONTACT, SOCIAL_LINKS } from "@/config/store-info";
import type { TemplateProduct, TokenName } from "@/templates/types";
import { landingContentSchema, type LandingContent } from "./landing-content.schema";

/** Default editable content for a landing page, before the owner saves anything. */
export function buildLandingDefaults({ name, logoUrl = "", tagline, page, products, tokens }: {
  name: string;
  logoUrl?: string;
  tagline: string;
  page: { locale: "en" | "bn"; intro: string };
  products: TemplateProduct[];
  tokens: Record<TokenName, string>;
}): LandingContent {
  const bn = page.locale === "bn";
  return landingContentSchema.parse({
    site: {
      name, tagline, description: page.intro, logoUrl,
      phoneDisplay: STORE_CONTACT.phoneDisplay, phoneTel: STORE_CONTACT.phoneTel, email: STORE_CONTACT.email,
      footerNote: "", orderLabel: bn ? "অর্ডার করুন" : "Order now", cartLabel: bn ? "কার্ট দেখুন" : "View cart", trackLabel: bn ? "অর্ডার ট্র্যাক করুন" : "Track order", socialLinks: SOCIAL_LINKS,
      tokens
    },
    page, productIds: [], demoProducts: products,
    sections: { story: true, features: true, reviews: true, faqs: true }
  });
}
export const landingStorageKey = (id: string) => `storeblocks-landing-content-${id}`;
