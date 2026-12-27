"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Adds automatic WebP/AVIF format and quality optimization (`f_auto,q_auto`) to
 * Cloudinary URLs when no transformation segment is already present.
 */
export function optimizeCloudinaryUrl(src: string, width?: number): string {
  if (!src.includes("res.cloudinary.com") || !src.includes("/image/upload/")) {
    return src;
  }
  const transform = width ? `f_auto,q_auto,w_${width}` : "f_auto,q_auto";
  // Avoid duplicating transforms if already applied.
  if (src.includes("/image/upload/f_auto")) return src;
  return src.replace("/image/upload/", `/image/upload/${transform}/`);
}

function isLocalPath(src: string): boolean {
  return src.startsWith("/") && !src.startsWith("//");
}

/**
 * Optimized image component with graceful offline/error fallback.
 * - Cloudinary URLs use Cloudinary on-the-fly transforms (`f_auto,q_auto`).
 * - Local / S3 assets can opt into Next.js `<Image>` optimization via `optimize`.
 */
export function SafeImage({
  src,
  alt,
  className,
  eager = false,
  optimize = false,
  width
}: {
  src?: string;
  alt: string;
  className?: string;
  /** Load immediately (hero images). Everything else loads lazily. */
  eager?: boolean;
  /** Use Next.js `<Image>` optimization for local or S3 assets. */
  optimize?: boolean;
  /** Optional target width for Cloudinary transform URLs. */
  width?: number;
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

  const isCloudinary = src.includes("res.cloudinary.com");
  const resolvedSrc = isCloudinary ? optimizeCloudinaryUrl(src, width) : src;

  if (optimize && !isCloudinary && (isLocalPath(resolvedSrc) || resolvedSrc.startsWith("https://"))) {
    return (
      <Image
        src={resolvedSrc}
        alt={alt}
        fill
        sizes={width ? `${width}px` : "(max-width: 768px) 100vw, 50vw"}
        priority={eager}
        onError={() => setFailed(true)}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
