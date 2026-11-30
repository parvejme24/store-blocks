import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "full", font: "serif", corners: "square", categories: "cards" };

function FashionHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const fashionTemplate: StoreTemplate = {
  id: "fashion",
  category: "Fashion & apparel",
  cliLayout: "fashion",
  thumbnail: "/themes/fashion.jpg",
  logo: "/store-logos/fashion.svg",
  name: "Fashion Editorial",
  tagline: "Light, serif and editorial",
  description: "Editorial hero, lookbook banners, category cards and a new-in grid for apparel and accessories.",
  tokens: {
    background: "38 30% 97%",
    foreground: "24 12% 16%",
    card: "38 30% 99%",
    primary: "24 12% 18%",
    "primary-foreground": "38 33% 97%",
    muted: "36 20% 93%",
    "muted-foreground": "24 6% 40%",
    accent: "30 25% 91%",
    border: "30 12% 86%"
  },
  samples: demo.products,
  demo,
  Home: FashionHome
};
