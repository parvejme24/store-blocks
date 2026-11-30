"use client";

import { useState } from "react";
import { ContactFaq } from "./ContactFaq";

/** Only one answer stays expanded; selecting it again closes the accordion. */
export function FaqAccordion({ items }: { items: { question: string; answer: string }[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <div className="divide-y divide-border">
      {items.map((item, index) => (
        <ContactFaq key={item.question} {...item} open={openIndex === index} onToggle={() => setOpenIndex((current) => current === index ? null : index)} />
      ))}
    </div>
  );
}
