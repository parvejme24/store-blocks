"use client";

import Link from "next/link";
import { Mail, Phone, ShoppingBag } from "lucide-react";
import type { LandingContent } from "@/lib/landing-content.schema";
import { SafeImage } from "../SafeImage";
import { SocialIcons } from "../SocialIcons";
import { useDemoCart } from "../StoreProviders";
import { editable, editableSection } from "@/lib/live-edit";

/** Logo mark beside the brand name. The logo is decorative because the name is always shown. */
function Brand({ name, logoUrl, small = false }: { name: string; logoUrl: string; small?: boolean }) {
  return <>
    {logoUrl && <SafeImage src={logoUrl} alt="" className={`shrink-0 rounded-xl object-contain ${small ? "h-8 w-8" : "h-9 w-9 sm:h-10 sm:w-10"}`} />}
    <span {...editable("site.name")} className={`min-w-0 font-semibold tracking-tight ${small ? "truncate text-base" : "line-clamp-2 text-base leading-tight sm:line-clamp-1 sm:text-xl"}`}>{name}</span>
  </>;
}

export function LandingHeader({ name, homeHref, basePath, bangla, settings }: { name: string; homeHref: string; basePath: string; bangla: boolean; settings: LandingContent["site"] }) {
  const cart = useDemoCart();
  return (
    <header {...editableSection("header", "Header")} className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
      <nav aria-label={bangla ? "নেভিগেশন" : "Landing navigation"} className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:h-20 sm:gap-3 sm:px-6 lg:px-8">
        <Link href={homeHref} className="flex min-w-0 items-center gap-2.5 rounded-lg sm:gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Brand name={name} logoUrl={settings.logoUrl} /></Link>
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          <Link href={`${basePath}/cart`} aria-label={settings.cartLabel} className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {cart.ready && cart.count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[10px] leading-4 text-primary-foreground">{cart.count}</span>}
          </Link>
          <Link href={`${homeHref}#order`} className="btn-brand min-h-11 whitespace-nowrap !px-3.5 text-[13px] sm:!px-5 sm:text-sm"><span {...editable("site.orderLabel")}>{settings.orderLabel}</span></Link>
        </div>
      </nav>
    </header>
  );
}

export function LandingFooter({ name, basePath, settings }: { name: string; basePath: string; bangla: boolean; settings: LandingContent["site"] }) {
  return (
    <footer {...editableSection("footer", "Footer")} className="mt-10 border-t border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div><p className="flex items-center gap-2.5"><Brand name={name} logoUrl={settings.logoUrl} small /></p><p className="mt-1 text-xs text-muted-foreground">© {new Date().getFullYear()} {name}</p>{settings.footerNote && <p {...editable("site.footerNote", { multiline: true })} className="mt-2 text-xs text-muted-foreground">{settings.footerNote}</p>}</div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <a href={`tel:${settings.phoneTel}`} className="inline-flex min-h-11 items-center gap-2 hover:text-primary"><Phone className="h-4 w-4" aria-hidden="true" /><span {...editable("site.phoneDisplay")}>{settings.phoneDisplay}</span></a>
          <a href={`mailto:${settings.email}`} className="inline-flex min-h-11 items-center gap-2 break-all hover:text-primary"><Mail className="h-4 w-4 shrink-0" aria-hidden="true" /><span {...editable("site.email")}>{settings.email}</span></a>
          <Link href={`${basePath}/track`} className="inline-flex min-h-11 items-center font-medium hover:text-primary"><span {...editable("site.trackLabel")}>{settings.trackLabel}</span></Link>
        </div>
        <SocialIcons links={settings.socialLinks} />
      </div>
    </footer>
  );
}
