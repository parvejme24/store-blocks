import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { honeyTemplate } from "../honey";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const honeyLandingTemplate = createLandingTemplate(honeyTemplate, {
  id: "honey-landing",
  name: "Hivecrest Honey",
  logo: "/landing-logos/honey-landing.svg",
  thumbnail: "/themes/honey-landing.jpg",
  category: "Honey landing page",
  tagline: "One product, one clear next step",
  description: "A focused honey landing page with a product story, quantity selector, pricing and checkout action.",
  content: content as ProductLandingCopy,
  tokens: { background: "43 48% 96%", foreground: "28 21% 18%", card: "42 40% 99%", primary: "35 68% 29%", "primary-foreground": "0 0% 100%", muted: "39 22% 92%", "muted-foreground": "30 12% 38%", accent: "40 64% 89%", border: "35 20% 83%" }
});
