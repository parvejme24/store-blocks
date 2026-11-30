import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { StoreMark } from "./StoreMark";
import { NewsletterForm } from "./NewsletterForm";
import { SocialIcons } from "./SocialIcons";
import { STORE_CONTACT, CONTACT_MAP_URL } from "@/config/store-info";
import { ACCEPTED_LOGOS, PaymentLogo } from "./PaymentLogos";

const FOOTER_LINK =
  "group inline-flex max-w-full items-center gap-2 rounded-sm text-muted-foreground transition-colors duration-200 hover:text-primary focus-visible:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 motion-reduce:transition-none";
const LINK_TEXT =
  "relative bg-gradient-to-r from-primary to-primary bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 ease-out group-hover:bg-[length:100%_1px] group-focus-visible:bg-[length:100%_1px] motion-reduce:transition-none";

type SiteFooterProps = {
  storeName: string;
  logoUrl?: string;
  categories?: string[];
  shopHref: string;
  homeHref: string;
  adminHref: string;
  cartHref?: string;
  loginHref?: string;
  wishlistHref?: string;
  aboutHref: string;
  contactHref: string;
  trackHref?: string;
};


/** Storefront footer: newsletter band, link columns, contact details, payment methods. */
export function SiteFooter({ storeName, logoUrl, categories = [], shopHref, homeHref, adminHref, cartHref, loginHref, wishlistHref, aboutHref, contactHref, trackHref = "/track" }: SiteFooterProps) {
  const accountHref = loginHref ?? "/account";
  const columns = [
    {
      title: "Shop",
      links: [
        { label: "All products", href: shopHref },
        ...categories.slice(0, 4).map((name) => ({ label: name, href: `${shopHref}?category=${encodeURIComponent(name)}` }))
      ]
    },
    {
      title: "My account",
      links: [
        { label: "Sign in", href: accountHref },
        { label: "Cart", href: cartHref ?? shopHref },
        { label: "Track order", href: trackHref },
        { label: "Wishlist", href: wishlistHref ?? shopHref }
      ]
    },
    {
      title: "Help",
      links: [
        { label: "About us", href: aboutHref },
        { label: "Contact us", href: contactHref },
        { label: "Shipping & delivery", href: "/docs" },
        { label: "Returns & refunds", href: "/docs" },
        { label: "Payment options", href: "/docs/payments" },
        { label: "Seller admin", href: adminHref }
      ]
    }
  ];

  return (
    <footer className="mt-auto">
      {/* Newsletter band */}
      <section className="border-t border-border bg-accent/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Get 10% off your first order</h2>
            <p className="mt-1 text-sm text-muted-foreground">Join our newsletter for new arrivals, offers and restock alerts.</p>
          </div>
          <NewsletterForm />
        </div>
      </section>

      <div className="border-t border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
            <div className="space-y-4">
              <Link href={homeHref} className="group flex w-fit items-center gap-2.5 rounded-sm text-lg font-bold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4">
                <StoreMark logoUrl={logoUrl} className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 group-focus-visible:-rotate-6 motion-reduce:transform-none motion-reduce:transition-none" />
                <span className={LINK_TEXT}>{storeName}</span>
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
                Quality products, fair prices and delivery you can count on.
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a href={`tel:${STORE_CONTACT.phoneTel}`} className={FOOTER_LINK}>
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className={LINK_TEXT}>{STORE_CONTACT.phoneDisplay}</span>
                  </a>
                </li>
                <li>
                  <a href={`mailto:${STORE_CONTACT.email}`} className={FOOTER_LINK}>
                    <Mail className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className={`${LINK_TEXT} min-w-0 break-all`}>{STORE_CONTACT.email}</span>
                  </a>
                </li>
                <li>
                  <a href={CONTACT_MAP_URL} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className={LINK_TEXT}>{STORE_CONTACT.addressShort}<span className="sr-only"> (opens in a new tab)</span></span>
                  </a>
                </li>
              </ul>
              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Follow us</p>
                <SocialIcons />
              </div>
            </div>

            {columns.map((column) => (
              <div key={column.title} className="space-y-3">
                <h2 className="text-sm font-semibold">{column.title}</h2>
                <ul className="space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link href={link.href} className={`${FOOTER_LINK} text-sm`}>
                        <span className={LINK_TEXT}>{link.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-border pt-6 md:flex-row md:items-center md:justify-between">
            <p className="text-xs text-muted-foreground">
              &copy; {new Date().getFullYear()} {storeName}. All rights reserved. Built with StoreBlocks.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-muted-foreground">We accept</span>
              <ul className="flex flex-wrap gap-1.5" aria-label="Payment methods we accept">
                {ACCEPTED_LOGOS.map((method) => (
                  <li key={method.value} title={method.label}>
                    <PaymentLogo method={method.value} className="h-7 w-12" />
                    <span className="sr-only">{method.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
