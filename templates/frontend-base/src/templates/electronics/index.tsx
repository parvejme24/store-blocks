import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "split", font: "sans", corners: "soft", categories: "cards" };

function ElectronicsHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const electronicsTemplate: StoreTemplate = {
  id: "electronics",
  category: "Electronics & gadgets",
  cliLayout: "electronics",
  thumbnail: "/themes/electronics.jpg",
  logo: "/store-logos/electronics.svg",
  name: "Volt Tech",
  tagline: "Clean white, sky-blue accents, spec-first",
  description: "Gadget hero with side deals, flash sale countdown and category cards for laptops, audio and accessories.",
  tokens: {
    background: "210 30% 97%",
    foreground: "220 30% 15%",
    card: "210 30% 99%",
    primary: "205 70% 40%",
    "primary-foreground": "0 0% 100%",
    muted: "214 25% 93%",
    "muted-foreground": "215 12% 40%",
    accent: "205 70% 94%",
    border: "214 20% 87%"
  },
  samples: demo.products,
  demo,
  Home: ElectronicsHome
};
