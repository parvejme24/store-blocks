import Link from "next/link";
import { Tags } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { ProductCard } from "@/components/store/ProductCard";
import type { TemplateProduct } from "@/templates/types";

export function DealsContent({ products, shopHref }: { products: TemplateProduct[]; shopHref: string }) {
  const picks = products.filter((product) => product.stock === undefined || product.stock > 0).slice(0, 12);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Reveal immediate distance={12}>
        <header className="rounded-3xl border border-border bg-accent/60 p-6 sm:p-10">
          <Tags className="h-8 w-8 text-primary" aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Today&apos;s deals</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">Explore today&apos;s product picks and find your next favourite.</p>
          <Link href={shopHref} className="btn-ghost mt-5">Browse all products</Link>
        </header>
      </Reveal>
      <section aria-label="Today's product picks" className="mt-10">
        {picks.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {picks.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border px-6 py-16 text-center">
            <h2 className="text-lg font-semibold">No deals available right now</h2>
            <p className="mt-2 text-sm text-muted-foreground">Check back soon for more product picks.</p>
            <Link href={shopHref} className="btn-brand mt-6">Visit the shop</Link>
          </div>
        )}
      </section>
    </div>
  );
}
