import type { ProductLandingCopy } from "@/components/store/landing/ProductLanding";
import { khejurGurTemplate } from "../khejur-gur";
import { createLandingTemplate } from "../landing";
import content from "./content.json";

export const gurBundleTemplate = createLandingTemplate(khejurGurTemplate, {
  id: "gur-bundle",
  name: "গুড়বাড়ি",
  logo: "/landing-logos/gur-bundle.svg",
  thumbnail: "/themes/gur-bundle.jpg",
  category: "Bangla two-product page",
  tagline: "পাটালি ও ঝোলা গুড়ের বিশেষ আয়োজন",
  description: "বাংলা কনটেন্ট, দুটি পণ্যের আলাদা পরিমাণ, মোট দাম এবং সরাসরি চেকআউটসহ একটি বিক্রয় পেজ।",
  content: content as ProductLandingCopy,
  productIds: khejurGurTemplate.samples.slice(0, 2).map((product) => product.id),
  tokens: { background: "42 38% 96%", foreground: "28 21% 18%", card: "42 40% 99%", primary: "24 48% 30%", "primary-foreground": "0 0% 100%", muted: "39 22% 92%", "muted-foreground": "30 12% 38%", accent: "37 43% 88%", border: "35 20% 83%" }
});
