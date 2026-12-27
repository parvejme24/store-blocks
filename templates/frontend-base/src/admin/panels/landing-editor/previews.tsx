"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Monitor, MousePointerClick, Smartphone } from "lucide-react";
import type { LandingContent } from "@/lib/landing-content.schema";
import type { LiveEditCommand, LiveEditMessage } from "@/lib/live-edit";
import type { LandingPreviewMessage } from "@/components/store/landing/ManagedLanding";

type Device = "mobile" | "desktop";
const DEVICE_WIDTH: Record<Device, number> = { mobile: 390, desktop: 1280 };

/**
 * The real landing page in an iframe, and the place the owner edits it. The page gets the
 * dashboard's unsaved content as it changes; its on-page editor (LiveEditor) sends edits back
 * through `onEdit`. It renders at a real phone or desktop width, scaled to fit, so breakpoints
 * and layouts match what visitors see.
 */
export function LivePagePreview({ src, content, section, onEdit, command }: {
  src: string;
  content: LandingContent;
  /** Section to scroll to. */
  section: string;
  onEdit: (message: LiveEditMessage) => void;
  /** A command for the page's editor; a new object is sent each time. */
  command: LiveEditCommand | null;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const onEditRef = useRef(onEdit);
  const [device, setDevice] = useState<Device>("desktop");
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [ready, setReady] = useState(false);

  useEffect(() => { onEditRef.current = onEdit; });

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height }); });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const post = (message: LandingPreviewMessage | LiveEditCommand) => frame.current?.contentWindow?.postMessage(message, window.location.origin);

  useEffect(() => {
    setReady(false);
    const onMessage = (event: MessageEvent<LandingPreviewMessage | LiveEditMessage>) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (data?.type === "landing-preview:ready") setReady(true);
      else if (typeof data?.type === "string" && data.type.startsWith("landing-edit:")) onEditRef.current(data as LiveEditMessage);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [src]);

  useEffect(() => {
    if (ready) post({ type: "landing-preview:content", content });
  }, [content, ready]);

  useEffect(() => {
    if (ready && command) post(command);
  }, [command, ready]);

  useEffect(() => {
    if (!ready) return;
    // Wait for the page to re-lay out (after a size change) before scrolling.
    const timer = window.setTimeout(() => post({ type: "landing-preview:scroll", section }), 450);
    return () => window.clearTimeout(timer);
  }, [section, ready, device]);

  const width = DEVICE_WIDTH[device];
  const scale = size.width ? Math.min(1, size.width / width) : 1;

  return <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-primary" />
        <span className="truncate">Click any text to edit it. Hover for more options.</span>
      </p>
      {!ready && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" />Loading</span>}
      <div role="radiogroup" aria-label="Preview size" className="ml-auto flex rounded-lg border border-border p-0.5">
        {([["desktop", Monitor, "Desktop"], ["mobile", Smartphone, "Phone"]] as const).map(([value, Icon, label]) => <button key={value} type="button" role="radio" aria-checked={device === value} onClick={() => setDevice(value)} className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs ${device === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}><Icon className="h-3.5 w-3.5" />{label}</button>)}
      </div>
    </div>
    <div ref={box} className="relative h-[calc(100vh-15rem)] min-h-[480px] overflow-hidden bg-muted/40">
      {size.width > 0 && <iframe
        ref={frame}
        src={src}
        title="Your landing page: click text to edit"
        className="absolute left-1/2 top-0 origin-top border-0 bg-background shadow-sm"
        style={{ width, height: size.height / scale, transform: `translateX(-50%) scale(${scale})` }}
      />}
      {!ready && <div className="absolute inset-0 flex items-center justify-center bg-card/60 text-xs text-muted-foreground">Loading your page…</div>}
    </div>
  </div>;
}
