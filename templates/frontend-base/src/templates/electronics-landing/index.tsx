import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { electronicsTemplate } from "../electronics";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const electronicsLandingTemplate = createLandingTemplate(electronicsTemplate, {
  id: "electronics-landing",
  name: "Hushwave Audio",
  logo: "/landing-logos/electronics-landing.svg",
  thumbnail: "/themes/electronics-landing.jpg",
  category: "Electronics landing page",
  tagline: "One gadget, one clear next step",
  description: "A focused electronics landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["e2"]
});
