"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { animate, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Native touch scrolling with Motion-powered previous/next controls. No autoplay. */
export function ReviewSlider({ title, items, columns = 3, previous = "Previous reviews", next = "Next reviews", titleProps }: { title: string; items: { id: string; content: ReactNode }[]; columns?: 2 | 3; previous?: string; next?: string; /** Extra attributes for the heading, e.g. on-page editor markers. */ titleProps?: Record<string, string> }) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const animation = useRef<ReturnType<typeof animate> | null>(null);
  const reduceMotion = useReducedMotion();
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const update = () => setEdges({ start: element.scrollLeft <= 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 });
    const observer = new ResizeObserver(update);
    observer.observe(element); if (element.firstElementChild) observer.observe(element.firstElementChild);
    element.addEventListener("scroll", update, { passive: true }); update();
    return () => { observer.disconnect(); element.removeEventListener("scroll", update); animation.current?.stop(); };
  }, [items.length]);
  function move(direction: number) {
    const element = viewport.current;
    if (!element) return;
    animation.current?.stop();
    const card = element.querySelector("li");
    const distance = (card?.getBoundingClientRect().width ?? element.clientWidth) + 20;
    const target = Math.max(0, Math.min(element.scrollWidth - element.clientWidth, element.scrollLeft + direction * distance));
    animation.current = animate(element.scrollLeft, target, { duration: reduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1], onUpdate: (value) => { element.scrollLeft = value; } });
  }
  return (
    <div role="region" aria-roledescription="carousel" aria-labelledby={`${id}-title`}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h3 id={`${id}-title`} {...titleProps} className="text-lg font-semibold">{title}</h3>
        {!(edges.start && edges.end) && <div className="flex gap-2">
          <button type="button" aria-label={previous} aria-controls={id} disabled={edges.start} onClick={() => move(-1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" aria-label={next} aria-controls={id} disabled={edges.end} onClick={() => move(1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
        </div>}
      </div>
      <div ref={viewport} id={id} tabIndex={0} onPointerDown={() => animation.current?.stop()} onWheel={() => animation.current?.stop()} onKeyDown={(event) => { if (event.target === event.currentTarget && ["ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); } }} className="overflow-x-auto overscroll-x-contain rounded-2xl pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ul className="flex items-stretch gap-5">{items.map((item) => <li key={item.id} className={`w-[88%] shrink-0 sm:w-[calc(50%_-_10px)] ${columns === 3 ? "lg:w-[calc(33.333333%_-_13.333333px)]" : ""}`}>{item.content}</li>)}</ul>
      </div>
    </div>
  );
}
