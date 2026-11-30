import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

const demo = demoJson as ThemeDemo;
const look: HomeStyle = {
  hero: "split",
  font: "serif",
  corners: "rounded",
  categories: "circles"
};
function Home({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const dryFruitsTemplate: StoreTemplate = {
  id: "dry-fruits",
  cliLayout: "dry-fruits",
  thumbnail: "/themes/dry-fruits.jpg",
  logo: "/store-logos/dry-fruits.svg",
  name: "Nut & Orchard",
  category: "Dry fruits, nuts & dates",
  tagline: "Pistachio greens and warm orchard neutrals",
  description: "A premium pantry store for almonds, cashews, dates, dried fruit and beautifully packed gift boxes.",
  tokens: {
    background: "40 30% 96%",
    foreground: "28 21% 18%",
    card: "42 40% 99%",
    primary: "92 27% 29%",
    "primary-foreground": "0 0% 100%",
    muted: "39 22% 92%",
    "muted-foreground": "30 12% 38%",
    accent: "83 24% 89%",
    border: "35 20% 83%"
  },
  samples: demo.products,
  demo,
  Home
};
