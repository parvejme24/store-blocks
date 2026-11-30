import { cn } from "@/lib/utils";
import { THEME_INIT_SCRIPT } from "./theme-scope";

/**
 * Wraps a page area that may switch between light and dark (landing page and docs only).
 * Dark tokens are defined for `[data-theme-scope][data-theme="dark"]` in globals.css, and
 * Tailwind's `dark:` variants only match inside this element.
 */
export function ThemeScope({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      data-theme-scope=""
      data-theme="light"
      // The init script may change data-theme before React hydrates.
      suppressHydrationWarning
      className={cn("min-h-screen bg-background text-foreground transition-colors", className)}
    >
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      {children}
    </div>
  );
}
