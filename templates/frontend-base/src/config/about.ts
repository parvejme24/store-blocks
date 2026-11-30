/**
 * Text for the About page. Replace it with your own story and numbers.
 * "{store}" is replaced with your store name.
 */
export const ABOUT_CONTENT = {
  eyebrow: "About us",
  title: "Good products, fair prices, delivered with care",
  intro:
    "{store} started with a simple idea: shopping online in Bangladesh should feel as trustworthy as buying from the shop down the road. We pick every product ourselves, price it honestly and deliver it to your door.",
  story: [
    "We began as a small team packing orders from a single room in Dhaka. Our first customers were friends and neighbours, and their feedback shaped everything we do today, from how we check products to how we pack them.",
    "Today we deliver across the country with trusted courier partners, accept cash on delivery and every major mobile wallet, and answer every message ourselves. We are still the same team, just a little bigger."
  ],
  stats: [
    { value: "10,000+", label: "Happy customers" },
    { value: "4.8 / 5", label: "Average rating" },
    { value: "64", label: "Districts delivered" },
    { value: "7 days", label: "Easy returns" }
  ],
  values: [
    { icon: "quality", title: "Checked before it ships", body: "Every order is inspected and packed by hand, so what arrives is what you saw." },
    { icon: "price", title: "Honest pricing", body: "Clear prices with no hidden charges. The total you see at checkout is what you pay." },
    { icon: "delivery", title: "Delivery you can track", body: "Fast delivery inside the city and reliable courier partners everywhere else." },
    { icon: "support", title: "Real people, real help", body: "Questions, returns or changes: talk to our team by phone, WhatsApp or email." }
  ]
} as const;
