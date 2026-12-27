import { z } from "zod";

const frontendEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .string()
    .url("NEXT_PUBLIC_API_URL must be a valid URL (e.g. http://localhost:4000)")
    .default("http://localhost:4000"),
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url("NEXT_PUBLIC_SITE_URL must be a valid URL (e.g. http://localhost:3000)")
    .default("http://localhost:3000"),
  NEXT_PUBLIC_DEMO_MODE: z.enum(["true", "false"]).optional()
});

export type FrontendEnv = z.infer<typeof frontendEnvSchema>;

let cached: FrontendEnv | null = null;

/**
 * Validates public frontend environment variables with clear error messages.
 * Only NEXT_PUBLIC_* variables belong here; secrets stay exclusively in backend/.env.
 */
export function getFrontendEnv(): FrontendEnv {
  if (cached) return cached;
  const parsed = frontendEnvSchema.safeParse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || undefined,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE || undefined
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid frontend environment configuration: ${details}`);
  }

  cached = parsed.data;
  return cached;
}

export const isDemoMode = () => process.env.NEXT_PUBLIC_DEMO_MODE === "true";
