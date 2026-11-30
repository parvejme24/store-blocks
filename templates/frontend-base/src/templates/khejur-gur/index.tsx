import { PremiumHome } from "@/components/store/home/PremiumHome";
import type { HomeStyle, StoreTemplate, TemplateHomeProps, ThemeDemo } from "../types";
import demoJson from "./demo.json";

const demo = demoJson as ThemeDemo;
const look: HomeStyle = {
  hero: "full",
  font: "sans",
  corners: "rounded",
  categories: "circles"
};
function Home({ products, shopHref }: TemplateHomeProps) {
  return <PremiumHome demo={demo} products={products} shopHref={shopHref} look={look} />;
}

export const khejurGurTemplate: StoreTemplate = {
  id: "khejur-gur",
  cliLayout: "khejur-gur",
  thumbnail: "/themes/khejur-gur.jpg",
  logo: "/store-logos/khejur-gur.svg",
  name: "খেজুরের ঘ্রাণ",
  category: "খেজুরের গুড় ও দেশি খাবার",
  tagline: "শীতের স্বাদ, বাংলার ঐতিহ্য",
  description: "পাটালি, ঝোলা গুড় ও শীতের পিঠার উপকরণ নিয়ে সম্পূর্ণ বাংলা কনটেন্টের একটি দেশি দোকান।",
  tokens: {
    background: "42 38% 96%",
    foreground: "28 21% 18%",
    card: "42 40% 99%",
    primary: "24 48% 30%",
    "primary-foreground": "0 0% 100%",
    muted: "39 22% 92%",
    "muted-foreground": "30 12% 38%",
    accent: "37 43% 88%",
    border: "35 20% 83%"
  },
  samples: demo.products,
  demo,
  Home
};
