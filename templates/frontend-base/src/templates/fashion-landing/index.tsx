import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { fashionTemplate } from "../fashion";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const fashionLandingTemplate = createLandingTemplate(fashionTemplate, {
  id: "fashion-landing",
  name: "Thread & Tide",
  logo: "/landing-logos/fashion-landing.svg",
  thumbnail: "/themes/fashion-landing.jpg",
  category: "Fashion landing page",
  tagline: "One shirt, one clear next step",
  description: "A focused apparel landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["f1"]
});
