import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "split", font: "sans", corners: "rounded", categories: "cards" };

function DefaultHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const defaultTemplate: StoreTemplate = {
  id: "default",
  category: "General store",
  cliLayout: "general",
  thumbnail: "/themes/default.jpg",
  logo: "/store-logos/default.svg",
  name: "Everyday Market",
  tagline: "Calm, clean and built for any catalogue",
  description: "A general store with a split hero, flash deals, category tiles and a rich footer.",
  tokens: {
    background: "40 23% 97%",
    foreground: "228 18% 20%",
    card: "40 30% 99%",
    primary: "238 48% 55%",
    "primary-foreground": "0 0% 100%",
    muted: "40 16% 94%",
    "muted-foreground": "228 9% 42%",
    accent: "238 45% 95%",
    border: "40 12% 87%"
  },
  samples: demo.products,
  demo,
  Home: DefaultHome
};
