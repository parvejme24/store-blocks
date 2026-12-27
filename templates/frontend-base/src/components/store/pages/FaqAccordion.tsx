"use client";

import { useState } from "react";
import { ContactFaq } from "./ContactFaq";
import { editableItem } from "@/lib/live-edit";

/** Only one answer stays expanded; selecting it again closes the accordion. */
/** `editList`: the content path of these items, for the dashboard's on-page editor (lib/live-edit). */
export function FaqAccordion({ items, editList }: { items: { question: string; answer: string }[]; editList?: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <div className="divide-y divide-border">
      {items.map((item, index) => (
        <div key={editList ? index : item.question} {...(editList ? editableItem(editList, index, "Question") : {})}>
          <ContactFaq {...item} editPath={editList ? `${editList}.${index}` : undefined} open={openIndex === index} onToggle={() => setOpenIndex((current) => current === index ? null : index)} />
        </div>
      ))}
    </div>
  );
}
