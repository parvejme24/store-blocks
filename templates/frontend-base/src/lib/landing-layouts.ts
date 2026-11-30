import type { LandingLayout } from "./landing-content.schema";

/** The page's layout, falling back to the older heroLayout field for content saved before layouts existed. */
export function resolveLayout(page: { layout?: LandingLayout; heroLayout?: "editorial" | "centered" }): LandingLayout {
  return page.layout ?? (page.heroLayout === "centered" ? "spotlight" : "classic");
}

/** Display names and one-line descriptions for each landing page layout. */
export const LANDING_LAYOUT_INFO: Record<LandingLayout, { name: string; description: string }> = {
  classic: { name: "Classic", description: "Text beside the photo, story and order form side by side." },
  spotlight: { name: "Spotlight", description: "Centred headline, wide photo, feature cards and a centred order form." },
  immersive: { name: "Immersive", description: "Bold full photo with text on top, brand-colour feature band." },
  showcase: { name: "Showcase", description: "Photo on the left, editorial story, numbered features, order band." }
};
