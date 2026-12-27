"use client";

import { useState } from "react";
import { Ruler, X } from "lucide-react";

const SIZE_ROWS = [
  { size: "S", chest: '36–38"', length: '27"', shoulder: '17"' },
  { size: "M", chest: '38–40"', length: '28"', shoulder: '18"' },
  { size: "L", chest: '40–42"', length: '29"', shoulder: '19"' },
  { size: "XL", chest: '42–44"', length: '30"', shoulder: '20"' }
];

export function SizeGuideModal() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        <Ruler className="h-3.5 w-3.5" aria-hidden="true" /> Size guide
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Size guide"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Size guide (inches)</h3>
              <button
                type="button"
                aria-label="Close size guide"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 hover:bg-accent"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="py-2">Size</th>
                  <th className="py-2">Chest</th>
                  <th className="py-2">Length</th>
                  <th className="py-2">Shoulder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {SIZE_ROWS.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2 font-semibold">{row.size}</td>
                    <td className="py-2 tabular-nums">{row.chest}</td>
                    <td className="py-2 tabular-nums">{row.length}</td>
                    <td className="py-2 tabular-nums">{row.shoulder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

export function LookbookGrid({
  items
}: {
  items: Array<{ title: string; imageUrl: string; href?: string }>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <a
          key={item.title}
          href={item.href || "#"}
          className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-muted"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.imageUrl}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4">
            <p className="text-sm font-semibold text-white">{item.title}</p>
          </div>
        </a>
      ))}
    </div>
  );
}
