"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Plain <img> that shows a soft placeholder if the image fails to load
 * (for example a demo photo while offline). Images come from the storage
 * provider or demo URLs, so they are not passed through next/image.
 */
export function SafeImage({
  src,
  alt,
  className,
  eager = false
}: {
  src?: string;
  alt: string;
  className?: string;
  /** Load immediately (hero images). Everything else loads lazily. */
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn("flex items-center justify-center bg-gradient-to-br from-muted via-card to-accent", className)}
      >
        <ImageOff className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
