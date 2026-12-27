"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export type SeoFaqItem = {
  question: string;
  answer: string;
};

/**
 * Animated FAQ accordion for the home page. Answers remain mounted in the DOM
 * so search engines can still crawl them while collapsed.
 */
export function SeoFaqList({ items }: { items: SeoFaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const baseId = useId();
  const reduceMotion = useReducedMotion();
  const transition = {
    duration: reduceMotion ? 0 : 0.32,
    ease: [0.22, 1, 0.36, 1] as const
  };

  return (
    <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
      {items.map((faq, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-faq-btn-${index}`;
        const panelId = `${baseId}-faq-panel-${index}`;

        return (
          <div
            key={faq.question}
            className={`transition-colors duration-300 ${open ? "bg-accent/30" : "hover:bg-accent/15"}`}
          >
            <h4>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex((current) => (current === index ? null : index))}
                className="flex w-full cursor-pointer items-center justify-between gap-4 p-5 text-left font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-6"
              >
                <span>{faq.question}</span>
                <motion.span
                  initial={false}
                  animate={{ rotate: open ? 180 : 0 }}
                  transition={transition}
                  className="shrink-0 text-muted-foreground"
                  aria-hidden="true"
                >
                  <ChevronDown className="h-4 w-4" />
                </motion.span>
              </button>
            </h4>
            <motion.div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              aria-hidden={!open}
              initial={false}
              animate={{
                height: open ? "auto" : 0,
                opacity: open ? 1 : 0
              }}
              transition={{
                height: transition,
                opacity: { duration: reduceMotion ? 0 : open ? 0.28 : 0.18, ease: "easeOut" }
              }}
              className="overflow-hidden"
            >
              <motion.p
                initial={false}
                animate={{ y: open ? 0 : -6 }}
                transition={transition}
                className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-6 sm:pb-6 sm:text-base"
              >
                {faq.answer}
              </motion.p>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
