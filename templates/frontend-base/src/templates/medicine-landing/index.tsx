import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { medicineTemplate } from "../medicine";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const medicineLandingTemplate = createLandingTemplate(medicineTemplate, {
  id: "medicine-landing",
  name: "SafeNest Care",
  logo: "/landing-logos/medicine-landing.svg",
  thumbnail: "/themes/medicine-landing.jpg",
  category: "Pharmacy landing page",
  tagline: "One home essential, one clear next step",
  description: "A focused pharmacy landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  productIds: ["m5"]
});
