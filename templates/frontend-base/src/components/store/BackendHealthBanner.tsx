"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { API_URL } from "@/lib/api";

/**
 * Dev-only startup banner shown when the frontend cannot reach the backend API.
 * Helps developers spot a stopped API server or wrong NEXT_PUBLIC_API_URL immediately.
 */
export function BackendHealthBanner() {
  const [unreachable, setUnreachable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return;

    let active = true;
    const controller = new AbortController();
    fetch(`${API_URL}/api/health`, { signal: controller.signal })
      .then((res) => {
        if (active && !res.ok) setUnreachable(true);
      })
      .catch(() => {
        if (active) setUnreachable(true);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  if (!unreachable || dismissed) return null;

  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span>
          Backend not reachable at <code className="font-mono font-semibold">{API_URL}</code>. Start the API server or check{" "}
          <code className="font-mono">frontend/.env.local</code>.
        </span>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss backend warning"
        className="rounded p-1 hover:bg-amber-500/20"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
