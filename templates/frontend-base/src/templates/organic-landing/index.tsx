import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { organicTemplate } from "../organic";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const organicLandingTemplate = createLandingTemplate(organicTemplate, {
  id: "organic-landing",
  name: "Sorisha Kitchen",
  logo: "/landing-logos/organic-landing.svg",
  thumbnail: "/themes/organic-landing.jpg",
  category: "Organic food landing page",
  tagline: "One kitchen staple, one clear next step",
  description: "A focused organic food landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["o2"]
});
