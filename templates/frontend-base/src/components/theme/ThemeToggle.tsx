"use client";

import { useEffect, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { readStoredTheme, storeTheme, type ScopeTheme } from "./theme-scope";

/** Light/dark switch for the nearest <ThemeScope>. Renders nothing useful outside one. */
export function ThemeToggle({ className }: { className?: string }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [theme, setTheme] = useState<ScopeTheme>("light");

  const scope = () => buttonRef.current?.closest<HTMLElement>("[data-theme-scope]") ?? null;

  // Sync with the saved choice. Also covers client-side navigation, where the init script does not run.
  useEffect(() => {
    const el = scope();
    if (!el) return;
    const initial = readStoredTheme() ?? (el.getAttribute("data-theme") === "dark" ? "dark" : "light");
    el.setAttribute("data-theme", initial);
    setTheme(initial);
  }, []);

  const toggle = () => {
    const next: ScopeTheme = theme === "dark" ? "light" : "dark";
    scope()?.setAttribute("data-theme", next);
    storeTheme(next);
    setTheme(next);
  };

  const isDark = theme === "dark";
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      title={isDark ? "Light theme" : "Dark theme"}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
