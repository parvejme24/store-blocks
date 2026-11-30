import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { dryFruitsTemplate } from "../dry-fruits";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const dryFruitsLandingTemplate = createLandingTemplate(dryFruitsTemplate, {
  id: "dry-fruits-landing",
  name: "Nutmeadow",
  logo: "/landing-logos/dry-fruits-landing.svg",
  thumbnail: "/themes/dry-fruits-landing.jpg",
  category: "Dry fruits landing page",
  tagline: "One gift box, one clear next step",
  description: "A focused gift-box landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["dry-fruits-6"]
});
