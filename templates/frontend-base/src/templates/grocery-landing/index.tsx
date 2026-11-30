import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { groceryTemplate } from "../grocery";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const groceryLandingTemplate = createLandingTemplate(groceryTemplate, {
  id: "grocery-landing",
  name: "Grainhouse Pantry",
  logo: "/landing-logos/grocery-landing.svg",
  thumbnail: "/themes/grocery-landing.jpg",
  category: "Grocery landing page",
  tagline: "One pantry staple, one clear next step",
  description: "A focused grocery landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["g6"]
});
