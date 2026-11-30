import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "split", font: "sans", corners: "rounded", categories: "circles" };

function GroceryHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const groceryTemplate: StoreTemplate = {
  id: "grocery",
  category: "Grocery & daily essentials",
  cliLayout: "grocery",
  thumbnail: "/themes/grocery.jpg",
  logo: "/store-logos/grocery.svg",
  name: "Fresh Grocer",
  tagline: "Fresh, friendly and fast to browse",
  description: "Aisle circles, today's deals with a countdown and bright produce banners for daily essentials.",
  tokens: {
    background: "90 25% 97%",
    foreground: "150 22% 14%",
    card: "90 30% 99%",
    primary: "152 45% 34%",
    "primary-foreground": "0 0% 100%",
    muted: "100 18% 93%",
    "muted-foreground": "150 8% 38%",
    accent: "140 35% 92%",
    border: "100 14% 86%"
  },
  samples: demo.products,
  demo,
  Home: GroceryHome
};
