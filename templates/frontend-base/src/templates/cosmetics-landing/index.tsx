import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { cosmeticsTemplate } from "../cosmetics";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const cosmeticsLandingTemplate = createLandingTemplate(cosmeticsTemplate, {
  id: "cosmetics-landing",
  name: "Dewbloom Skin",
  logo: "/landing-logos/cosmetics-landing.svg",
  thumbnail: "/themes/cosmetics-landing.jpg",
  category: "Beauty landing page",
  tagline: "One serum, one clear next step",
  description: "A focused skincare landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["c1"]
});
