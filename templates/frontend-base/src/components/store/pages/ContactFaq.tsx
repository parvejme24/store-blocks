"use client";

import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { editable } from "@/lib/live-edit";

export function ContactFaq({ question, answer, open: controlledOpen, onToggle, editPath }: { question: string; answer: string; open?: boolean; onToggle?: () => void; editPath?: string }) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const id = useId();
  const reduceMotion = useReducedMotion();
  const transition = { duration: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div>
      <h3>
        <button
          id={`${id}-question`}
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-answer`}
          onClick={() => onToggle ? onToggle() : setLocalOpen((value) => !value)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-sm py-3 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span {...(editPath ? editable(`${editPath}.question`) : {})}>{question}</span>
          <motion.span initial={false} animate={{ rotate: open ? 45 : 0 }} transition={transition} className="shrink-0 text-muted-foreground" aria-hidden="true">
            <Plus className="h-4 w-4" />
          </motion.span>
        </button>
      </h3>
      <motion.div
        id={`${id}-answer`}
        role="region"
        aria-labelledby={`${id}-question`}
        aria-hidden={!open}
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={transition}
        className="overflow-hidden"
      >
        <p {...(editPath ? editable(`${editPath}.answer`, { multiline: true }) : {})} className="pb-4 text-sm leading-relaxed text-muted-foreground">{answer}</p>
      </motion.div>
    </div>
  );
}
