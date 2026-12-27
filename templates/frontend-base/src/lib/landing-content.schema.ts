import { z } from "zod";
import { parseVideo } from "./video";
const text = z.string().max(5000);
const short = z.string().max(240);
const url = z.string().max(2048).refine((value) => !value || /^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value), "Use an image path or an HTTP(S) URL");
const social = z.object({ network: z.enum(["facebook", "instagram", "youtube", "tiktok", "x"]), url });
const color = z.string().regex(/^\d{1,3}(?:\.\d+)?\s+\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%$/, "Use HSL values such as 35 68% 29%");
const tokens = z.object({ background: color, foreground: color, card: color, primary: color, "primary-foreground": color, muted: color, "muted-foreground": color, accent: color, border: color });
const offer = z.object({
  title: short, description: text, total: short, quantity: short, buy: short, add: short, added: short, viewCart: short, delivery: text,
  unavailable: short, error: text, busy: short, addSingle: short.optional(), remove: short.optional(), removed: short.optional(), emptyCart: text.optional(), inCart: short.optional(), unitPrice: short.optional()
});
const reviews = z.object({
  eyebrow: short, title: short, intro: text, textTitle: short, videoTitle: short, previousLabel: short.optional(), nextLabel: short.optional(), sampleLabel: short, videoPlaceholder: short, playLabel: short, videoError: short,
  text: z.array(z.object({ id: short.min(1), author: short, quote: text, rating: z.number().min(0).max(5), sample: z.boolean() })).max(100),
  videos: z.array(z.object({ id: short.min(1), author: short, title: short, poster: url, url, sample: z.boolean(), captionsUrl: url.optional(), captionsLanguage: short.optional(), transcript: text.optional() })).max(100)
});
const product = z.object({ id: short.min(1), name: short.min(1), slug: short.min(1), priceMinor: z.number().int().nonnegative(), currency: z.string().length(3), category: short.optional(), stock: z.number().int().nonnegative().optional(), imageUrl: url.optional(), imageAlt: short.optional(), rating: z.number().min(0).max(5).optional(), compareAtPriceMinor: z.number().int().nonnegative().nullable().optional() });
/** Page structures a landing page can use. Owners switch between them in the dashboard. */
export const LANDING_LAYOUTS = ["classic", "spotlight", "immersive", "showcase"] as const;
export type LandingLayout = (typeof LANDING_LAYOUTS)[number];
export const landingContentSchema = z.object({
  site: z.object({ name: short.min(1), tagline: short, description: text, logoUrl: url, phoneDisplay: short, phoneTel: short, email: z.string().email(), footerNote: text, orderLabel: short, cartLabel: short, trackLabel: short, socialLinks: z.array(social).max(5), tokens }),
  page: z.object({ locale: z.enum(["en", "bn"]), layout: z.enum(LANDING_LAYOUTS).optional(), heroLayout: z.enum(["editorial", "centered"]).optional(), imageCredit: z.object({ name: short, href: url }).optional(), eyebrow: short, title: short.min(1), intro: text, image: url, video: url.refine((value) => !value || parseVideo(value) !== null, "Use a YouTube link or an .mp4, .webm or .ogv video file").optional(), imageAlt: short, cta: short,
    storyEyebrow: short, storyTitle: short, story: text, storyImage: url.optional(), storyImageAlt: short.optional(), features: z.array(z.object({ title: short, body: text })).max(30), faqTitle: short, faqs: z.array(z.object({ question: short.min(1), answer: text })).max(100), offer, reviews: reviews.optional() }),
  productIds: z.array(short.min(1)).max(12),
  demoProducts: z.array(product).max(12),
  sections: z.object({ story: z.boolean(), features: z.boolean(), reviews: z.boolean(), faqs: z.boolean() })
});
export type LandingContent = z.infer<typeof landingContentSchema>;
export type LandingRecord = { content: LandingContent | null; published: LandingContent | null; revision: number };
