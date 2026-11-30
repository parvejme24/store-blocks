"use client";

import { useEffect, useState } from "react";

function untilMidnight(): [number, number, number] {
  const now = new Date();
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const total = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
}

/** Counts down to midnight. Renders placeholders until mounted so server and client HTML match. */
export function DealCountdown({ locale = "en" }: { locale?: "en" | "bn" }) {
  const [parts, setParts] = useState<[number, number, number] | null>(null);

  useEffect(() => {
    setParts(untilMidnight());
    const id = window.setInterval(() => setParts(untilMidnight()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const labels = locale === "bn" ? ["ঘণ্টা", "মিনিট", "সেকেন্ড"] : ["hrs", "min", "sec"];
  return (
    <div className="flex items-center gap-1.5" aria-label="Time left for today's deals" role="timer">
      {labels.map((label, i) => (
        <span key={label} className="flex items-baseline gap-0.5">
          <span className="min-w-[2.25rem] rounded-md bg-foreground px-1.5 py-1 text-center text-sm font-bold tabular-nums text-background">
            {parts ? String(parts[i]).padStart(2, "0") : "--"}
          </span>
          <span className="text-[10px] font-medium uppercase text-muted-foreground">{label}</span>
        </span>
      ))}
    </div>
  );
}
