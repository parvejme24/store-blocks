import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "full", font: "serif", corners: "soft", categories: "circles" };

function CosmeticsHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const cosmeticsTemplate: StoreTemplate = {
  id: "cosmetics",
  category: "Beauty & cosmetics",
  cliLayout: "cosmetics",
  thumbnail: "/themes/cosmetics.jpg",
  logo: "/store-logos/cosmetics.svg",
  name: "Soft Glow",
  tagline: "Soft blush tones and serif headlines",
  description: "Full-width beauty hero, shop-by-concern circles and routine banners for skincare and makeup.",
  tokens: {
    background: "340 30% 97%",
    foreground: "330 15% 18%",
    card: "340 30% 99%",
    primary: "340 42% 50%",
    "primary-foreground": "0 0% 100%",
    muted: "340 22% 94%",
    "muted-foreground": "330 8% 42%",
    accent: "340 45% 94%",
    border: "340 18% 88%"
  },
  samples: demo.products,
  demo,
  Home: CosmeticsHome
};
