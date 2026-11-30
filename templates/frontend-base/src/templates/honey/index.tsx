import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

const demo = demoJson as ThemeDemo;
const look: HomeStyle = {
  hero: "full",
  font: "serif",
  corners: "rounded",
  categories: "circles"
};
function Home({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const honeyTemplate: StoreTemplate = {
  id: "honey",
  cliLayout: "honey",
  thumbnail: "/themes/honey.jpg",
  logo: "/store-logos/honey.svg",
  name: "Amber & Hive",
  category: "Honey & bee products",
  tagline: "Golden amber, cream and a little sweetness",
  description: "A warm honey storefront for floral varieties, honeycomb, tasting sets and gift jars.",
  tokens: {
    background: "43 48% 96%",
    foreground: "28 21% 18%",
    card: "42 40% 99%",
    primary: "35 68% 29%",
    "primary-foreground": "0 0% 100%",
    muted: "39 22% 92%",
    "muted-foreground": "30 12% 38%",
    accent: "40 64% 89%",
    border: "35 20% 83%"
  },
  samples: demo.products,
  demo,
  Home
};
