import type { Transition } from "motion/react";

export type ThemeMotionName = "minimal" | "bold" | "elegant";

export type ThemeMotionPreset = {
  /** Primary entrance / panel transition. */
  transition: Transition;
  /** Subtle spring for buttons, badges, and interactive cards. */
  spring: Transition;
  /** Vertical offset used for reveal animations (px). */
  revealOffset: number;
  /** Stagger step between sibling cards/items (seconds). */
  stagger: number;
};

/**
 * Per-theme Motion presets matching StoreBlocks' three visual themes:
 * - minimal: crisp, restrained, fast
 * - bold: energetic, snappy spring physics
 * - elegant: slow, fluid easing curve
 */
export const THEME_MOTION_PRESETS: Record<ThemeMotionName, ThemeMotionPreset> = {
  minimal: {
    transition: { duration: 0.24, ease: [0.25, 0.1, 0.25, 1] },
    spring: { type: "spring", stiffness: 420, damping: 36, mass: 0.8 },
    revealOffset: 10,
    stagger: 0.04
  },
  bold: {
    transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
    spring: { type: "spring", stiffness: 520, damping: 28, mass: 0.7 },
    revealOffset: 18,
    stagger: 0.05
  },
  elegant: {
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    spring: { type: "spring", stiffness: 280, damping: 30, mass: 1 },
    revealOffset: 14,
    stagger: 0.07
  }
};

export function getThemeMotionPreset(
  theme?: string | null,
  reducedMotion = false
): ThemeMotionPreset {
  const key: ThemeMotionName =
    theme === "bold" || theme === "elegant" ? theme : "minimal";
  const preset = THEME_MOTION_PRESETS[key];
  if (!reducedMotion) return preset;
  return {
    transition: { duration: 0 },
    spring: { duration: 0 },
    revealOffset: 0,
    stagger: 0
  };
}
