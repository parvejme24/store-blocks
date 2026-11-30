import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { defaultTemplate } from "../default";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const generalLandingTemplate = createLandingTemplate(defaultTemplate, {
  id: "general-landing",
  name: "Carryall Co.",
  logo: "/landing-logos/general-landing.svg",
  thumbnail: "/themes/general-landing.jpg",
  category: "General store landing page",
  tagline: "One product, one clear next step",
  description: "A focused general store landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["d3"]
});
