import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

/** Home page content (hero, banners, categories, products). Edit demo.json to change it. */
const demo = demoJson as ThemeDemo;

const look: HomeStyle = { hero: "split", font: "sans", corners: "soft", categories: "cards" };

function MedicineHome({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const medicineTemplate: StoreTemplate = {
  id: "medicine",
  category: "Medicine & pharmacy",
  cliLayout: "medicine",
  thumbnail: "/themes/medicine.jpg",
  logo: "/store-logos/medicine.svg",
  name: "Care Pharmacy",
  tagline: "Soft sage, warm ivory and reassuring care",
  description: "Pharmacy hero with prescription upload promo, health categories and essentials for daily care.",
  tokens: {
    background: "45 24% 96%",
    foreground: "164 15% 20%",
    card: "42 20% 98%",
    primary: "164 29% 29%",
    "primary-foreground": "0 0% 100%",
    muted: "150 12% 92%",
    "muted-foreground": "160 9% 39%",
    accent: "150 20% 91%",
    border: "150 12% 83%"
  },
  samples: demo.products,
  demo,
  Home: MedicineHome
};
