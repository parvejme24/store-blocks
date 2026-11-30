import { ShoppingBag } from "lucide-react";

/**
 * The store's logo mark, or a brand-colour tile with a bag icon when no logo is set.
 * Decorative: the store name is always shown or announced next to it.
 */
export function StoreMark({ logoUrl, size = "h-9 w-9", className = "" }: { logoUrl?: string; size?: string; className?: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- small local SVG; next/image adds nothing here
    return <img src={logoUrl} alt="" width={36} height={36} className={`${size} shrink-0 rounded-xl object-contain shadow-sm ${className}`} />;
  }
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground ${className}`}>
      <ShoppingBag className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}
