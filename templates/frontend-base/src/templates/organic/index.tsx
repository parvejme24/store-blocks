import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "full", font: "serif", corners: "rounded", categories: "circles" };

function OrganicHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const organicTemplate: StoreTemplate = {
  id: "organic",
  category: "Organic & natural food",
  cliLayout: "organic",
  thumbnail: "/themes/organic.jpg",
  logo: "/store-logos/organic.svg",
  name: "Earth & Harvest",
  tagline: "Earthy greens and honest ingredients",
  description: "Full-width harvest hero, pantry circles and farm-story banners for organic and natural food.",
  tokens: {
    background: "60 25% 96%",
    foreground: "100 15% 16%",
    card: "60 30% 98%",
    primary: "95 30% 33%",
    "primary-foreground": "60 30% 97%",
    muted: "70 18% 92%",
    "muted-foreground": "100 6% 40%",
    accent: "80 30% 90%",
    border: "70 14% 85%"
  },
  samples: demo.products,
  demo,
  Home: OrganicHome
};
