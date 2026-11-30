import { Reveal } from "@/components/motion/Reveal";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { STORE_CONTACT, CONTACT_FAQS, CONTACT_MAP_URL } from "@/config/store-info";
import { ContactForm } from "./ContactForm";
import { FaqAccordion } from "./FaqAccordion";
import { SocialIcons } from "../SocialIcons";



/** Contact page body. Details come from src/config/store-info.json. */
export function ContactContent({ storeName }: { storeName: string }) {
  const c = STORE_CONTACT;

  const cards = [
    { icon: Phone, title: "Call us", value: c.phoneDisplay, href: `tel:${c.phoneTel}`, note: c.callHours },
    { icon: Mail, title: "Email", value: c.email, href: `mailto:${c.email}`, note: c.replyTime },
    { icon: MapPin, title: "Visit us", value: c.address, href: CONTACT_MAP_URL, note: "Open in Google Maps", external: true }
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <Reveal immediate distance={12}><header className="max-w-2xl space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Contact</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">We&apos;re here to help</h1>
        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Questions about an order, a product or a return? Reach the {storeName} team any way you like.
        </p>
      </header></Reveal>

      {/* Ways to reach us */}
      <ul className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-3 sm:gap-4">
        {cards.map(({ icon: Icon, title, value, href, note, external }, index) => (
          <li key={title}>
            <Reveal delay={index * 0.08} className="h-full">
            <a
              href={href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              // Phones: compact row (icon beside text). Tablet and up: card with the icon on top.
              className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-4 transition-all sm:flex-col sm:gap-0 sm:p-5 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col sm:mt-4 sm:w-full">
                <span className="text-sm font-semibold">{title}</span>
                <span className="mt-0.5 break-words text-sm text-foreground/85 sm:mt-1">{value}</span>
                <span className="mt-1 text-xs text-muted-foreground sm:mt-auto sm:pt-3">{note}</span>
              </span>
            </a>
            </Reveal>
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
        <Reveal>
          <ContactForm />
        </Reveal>

        <aside className="space-y-6">
          <Reveal><section aria-labelledby="hours-title" className="rounded-2xl border border-border bg-card p-5">
            <h2 id="hours-title" className="flex items-center gap-2 font-semibold">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              Opening hours
            </h2>
            <dl className="mt-3 divide-y divide-border text-sm">
              {c.hours.map((row) => (
                <div key={row.days} className="py-2 first:pt-0 last:pb-0">
                  <dt className="text-muted-foreground">{row.days}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">{row.time}</dd>
                </div>
              ))}
            </dl>
          </section></Reveal>

          <Reveal delay={0.08}><section aria-labelledby="faq-title" className="rounded-2xl border border-border bg-card p-5">
            <h2 id="faq-title" className="font-semibold">Quick answers</h2>
            <div className="mt-2 divide-y divide-border">
              <FaqAccordion items={CONTACT_FAQS.map((faq) => ({ question: faq.q, answer: faq.a }))} />
            </div>
          </section></Reveal>

          <Reveal delay={0.12}>
            <section aria-labelledby="contact-social-title" className="space-y-4 rounded-2xl border border-border bg-card p-5">
              <h2 id="contact-social-title" className="font-semibold">Follow us</h2>
              <SocialIcons />
            </section>
          </Reveal>
        </aside>
      </div>
    </div>
  );
}
