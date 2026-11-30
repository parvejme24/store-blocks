"use client";

import { useState } from "react";
import { apiPost } from "@/lib/api";
import { Check } from "lucide-react";

/** Newsletter signup persists through the storefront API. */
export function NewsletterForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <p className="inline-flex items-center gap-2 rounded-lg bg-background/70 px-4 py-3 text-sm font-medium" role="status">
        <Check className="h-4 w-4 text-primary" aria-hidden="true" />
        Thanks for subscribing. Look out for our next offer.
      </p>
    );
  }

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (loading) return;
        const email = String(new FormData(event.currentTarget).get("email") ?? "");
        setLoading(true); setError("");
        const result = await apiPost("/api/storefront/newsletter", { email });
        setLoading(false);
        if (result.ok) setDone(true); else setError(result.message);
      }}
      className="flex w-full min-w-0 max-w-md flex-col gap-2 sm:flex-row sm:flex-wrap"
    >
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="Your email address"
        className="h-11 min-h-11 w-full min-w-0 shrink-0 rounded-lg border border-border bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30 sm:w-auto sm:flex-1"
      />
      <button
        type="submit"
        disabled={loading}
        className="h-11 w-full shrink-0 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:w-auto"
      >
        {loading ? "Subscribing…" : "Subscribe"}
      </button>
      {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
    </form>
  );
}
