"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Copy, EyeOff, ImageIcon, Pencil, Plus, Settings2, Trash2, Video } from "lucide-react";
import type { LiveEditCommand, LiveEditMessage } from "@/lib/live-edit";

/**
 * On-page editor for the dashboard preview (`?preview=live` inside the dashboard iframe).
 * Hovering tagged content (lib/live-edit) outlines it and shows its actions; clicking text edits
 * it in place. Every change is sent to the dashboard, which owns the content, history and saving.
 * Visitors never load this file.
 */

type Targets = { text?: HTMLElement; image?: HTMLElement; item?: HTMLElement; product?: HTMLElement; section?: HTMLElement };
type Editing = { el: HTMLElement; node: ChildNode | null; original: string; path: string; multiline: boolean; cleanup: () => void };

const TOGGLEABLE = new Set(["story", "features", "reviews", "faqs"]);
const BLUE = "#2563eb";
/** How long the toolbars stay after the pointer moves away, in ms. */
const HOVER_DELAY = 450;
/** Invisible margin around toolbars that bridges the gap to the outlined content. */
const BRIDGE = 10;

function targetsFrom(node: EventTarget | null): Targets {
  if (!(node instanceof Element)) return {};
  return {
    text: node.closest<HTMLElement>("[data-edit]") ?? undefined,
    image: node.closest<HTMLElement>("[data-edit-image]") ?? undefined,
    item: node.closest<HTMLElement>("[data-edit-item]") ?? undefined,
    product: node.closest<HTMLElement>("[data-edit-product]") ?? undefined,
    section: node.closest<HTMLElement>("[data-edit-section]") ?? undefined
  };
}

const same = (a: Targets, b: Targets) => a.text === b.text && a.image === b.image && a.item === b.item && a.product === b.product && a.section === b.section;

const imageMessage = (el: HTMLElement): LiveEditMessage => ({ type: "landing-edit:image", path: el.dataset.editImage ?? "", alt: el.dataset.editAlt, video: el.dataset.editVideo });

function post(message: LiveEditMessage) {
  window.parent.postMessage(message, window.location.origin);
}

function plaintextSupported() {
  try { const probe = document.createElement("div"); probe.contentEditable = "plaintext-only"; return probe.contentEditable === "plaintext-only"; } catch { return false; }
}

const EDITOR_CSS = `
[data-edit]{cursor:text}
[data-edit]:empty::before{content:attr(data-edit-placeholder);opacity:.45;font-style:italic}
[data-edit]:empty{display:inline-block;min-width:4ch}
[data-edit][contenteditable]{outline:2px solid ${BLUE};outline-offset:3px;border-radius:2px;cursor:text;user-select:text;-webkit-user-select:text}
[data-edit-image]{cursor:pointer}
`;

export function LiveEditor() {
  const root = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [hover, setHover] = useState<Targets>({});
  const hoverRef = useRef<Targets>({});
  const [editing, setEditingState] = useState<HTMLElement | null>(null);
  const editingRef = useRef<Editing | null>(null);
  const [, setFrame] = useState(0);

  useEffect(() => {
    setMounted(true);
    const style = document.createElement("style");
    style.textContent = EDITOR_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  // Keep outlines attached to content while the page scrolls, resizes or re-renders.
  useEffect(() => {
    let id = 0;
    let last = "";
    const loop = () => {
      const els = [hover.text, hover.image, hover.item, hover.product, hover.section, editing];
      const key = els.map((el) => { if (!el) return ""; const r = el.getBoundingClientRect(); return `${r.x},${r.y},${r.width},${r.height}`; }).join("|");
      if (key !== last) { last = key; setFrame((value) => value + 1); }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [hover, editing]);

  function finish(save: boolean) {
    const current = editingRef.current;
    if (!current) return;
    editingRef.current = null;
    setEditingState(null);
    const { el, node, original, path, multiline, cleanup } = current;
    cleanup();
    let value = el.innerText.replace(/ /g, " ");
    value = multiline ? value.replace(/\n{3,}/g, "\n\n").trim() : value.replace(/\s*\n\s*/g, " ").trim();
    el.removeAttribute("contenteditable");
    // Put back the text node React rendered, unchanged, so React can update it with the saved value.
    if (node) { node.nodeValue = original; el.replaceChildren(node); } else el.replaceChildren();
    if (save && value !== original.trim()) post({ type: "landing-edit:set", path, value });
  }

  function start(el: HTMLElement) {
    if (editingRef.current?.el === el) return;
    finish(true);
    const node = el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE ? el.firstChild : null;
    const onBlur = () => { if (editingRef.current?.el === el) finish(true); };
    // Paste as plain text, even where plaintext-only editing is not supported.
    const onPaste = (event: ClipboardEvent) => { event.preventDefault(); document.execCommand("insertText", false, event.clipboardData?.getData("text/plain") ?? ""); };
    el.addEventListener("blur", onBlur);
    el.addEventListener("paste", onPaste);
    const cleanup = () => { el.removeEventListener("blur", onBlur); el.removeEventListener("paste", onPaste); };
    editingRef.current = { el, node, original: el.textContent ?? "", path: el.dataset.edit ?? "", multiline: el.hasAttribute("data-edit-multiline"), cleanup };
    setEditingState(el);
    el.setAttribute("contenteditable", plaintextSupported() ? "plaintext-only" : "true");
    el.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection?.removeAllRanges(); selection?.addRange(range);
  }

  useEffect(() => {
    const inEditor = (target: EventTarget | null) => target instanceof Node && Boolean(root.current?.contains(target));

    // Hover intent: moving within the same item or section updates at once, but moving elsewhere
    // waits a moment, so the pointer can travel to a toolbar across other content without it vanishing.
    let pending: number | undefined;
    let latest: Targets = {};
    const cancel = () => { window.clearTimeout(pending); pending = undefined; };
    const show = (next: Targets) => { cancel(); hoverRef.current = next; setHover(next); };

    const onMove = (event: PointerEvent) => {
      if (inEditor(event.target)) { cancel(); return; }
      const next = targetsFrom(event.target);
      const current = hoverRef.current;
      if (same(current, next)) { cancel(); return; }
      // Safe zone: between the outlined content and its toolbar, keep the toolbar, even when the
      // pointer crosses neighbouring content (the toolbar often sits over the item above).
      const anchor = current.item ?? current.product ?? current.image ?? current.text;
      const bar = root.current?.querySelector<HTMLElement>("[data-anchor-toolbar]");
      if (anchor && bar && !(event.target instanceof Node && anchor.contains(event.target))) {
        const a = anchor.getBoundingClientRect();
        const b = bar.getBoundingClientRect();
        const inside = event.clientX >= Math.min(a.left, b.left) && event.clientX <= Math.max(a.right, b.right) && event.clientY >= Math.min(a.top, b.top) && event.clientY <= Math.max(a.bottom, b.bottom);
        if (inside) { cancel(); return; }
      }
      // Within the same item, keep the text toolbar until another text or image is hovered, so its
      // buttons don't shift under the pointer.
      if (next.item && next.item === current.item && (current.text || current.image) && !next.text && !next.image) { cancel(); return; }
      const nearby = !current.section || (next.section === current.section && (!current.item || next.item === current.item));
      if (nearby) { show(next); return; }
      latest = next;
      if (pending === undefined) pending = window.setTimeout(() => show(latest), HOVER_DELAY);
    };
    const onLeave = (event: PointerEvent) => { if (!event.relatedTarget) { latest = {}; cancel(); pending = window.setTimeout(() => show(latest), HOVER_DELAY); } };

    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (inEditor(target) || !(target instanceof Element)) return;
      const current = editingRef.current;
      if (current?.el.contains(target)) { event.preventDefault(); event.stopPropagation(); return; }
      const text = target.closest<HTMLElement>("[data-edit]");
      if (text) { event.preventDefault(); event.stopPropagation(); start(text); return; }
      if (current) finish(true);
      const image = target.closest<HTMLElement>("[data-edit-image]");
      if (image && !target.closest("button, a")) { event.preventDefault(); post(imageMessage(image)); return; }
      // While editing, links don't navigate and cart buttons don't change the cart.
      if (target.closest("a") || target.closest("[data-edit-section='offer'] button, [data-edit-section='header'] button")) { event.preventDefault(); event.stopPropagation(); }
    };

    const onKey = (event: KeyboardEvent) => {
      const current = editingRef.current;
      const mod = event.metaKey || event.ctrlKey;
      if (current) {
        event.stopPropagation();
        if (event.key === "Escape") { event.preventDefault(); finish(false); current.el.blur(); }
        else if (event.key === "Enter" && (!current.multiline || mod)) { event.preventDefault(); finish(true); current.el.blur(); }
        else if (mod && event.key.toLowerCase() === "s") { event.preventDefault(); finish(true); post({ type: "landing-edit:key", key: "save" }); }
        return;
      }
      if (!mod) return;
      const key = event.key.toLowerCase();
      if (key === "z") { event.preventDefault(); post({ type: "landing-edit:key", key: event.shiftKey ? "redo" : "undo" }); }
      else if (key === "y") { event.preventDefault(); post({ type: "landing-edit:key", key: "redo" }); }
      else if (key === "s") { event.preventDefault(); post({ type: "landing-edit:key", key: "save" }); }
    };

    // Commands from the dashboard, such as "start editing the item just added".
    const onMessage = (event: MessageEvent<LiveEditCommand>) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (event.data?.type !== "landing-edit:start") return;
      const path = event.data.path;
      let tries = 0;
      const attempt = () => {
        const el = document.querySelector<HTMLElement>(`[data-edit="${CSS.escape(path)}"]`);
        if (el) { el.scrollIntoView({ block: "center", behavior: "auto" }); start(el); }
        else if (tries++ < 20) window.setTimeout(attempt, 50);
      };
      attempt();
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("message", onMessage);
    return () => {
      cancel();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("message", onMessage);
    };
    // start() and finish() only use refs and state setters, so registering once is safe.
  }, []);

  if (!mounted) return null;

  const { text, image, item, product, section } = hover;
  const itemList = item?.dataset.editItem;
  const itemIndex = Number(item?.dataset.editIndex ?? -1);
  const sectionId = section?.dataset.editSection ?? "";
  const sectionImage = section?.querySelector<HTMLElement>("[data-edit-image]");
  const anchor = item ?? product ?? image ?? text;

  return createPortal(<div ref={root} data-live-editor="" style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 2147483000, fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
    {section && !editing && <Outline el={section} color="rgba(37,99,235,.35)" dashed />}
    {item && !editing && <Outline el={item} color="rgba(37,99,235,.6)" dashed />}
    {product && !editing && <Outline el={product} color="rgba(37,99,235,.6)" dashed />}
    {(text ?? image) && !editing && <Outline el={(text ?? image)!} color={BLUE} />}

    {section && !editing && <SectionChip el={section}>
      <span style={{ fontWeight: 600, padding: "0 6px" }}>{section.dataset.editLabel}</span>
      {section.dataset.editList && <Tool icon={Plus} label={`Add ${section.dataset.editNoun ?? "item"}`} text onClick={() => post({ type: "landing-edit:add", list: section.dataset.editList! })} />}
      {sectionImage && <Tool icon={sectionImage.dataset.editVideo ? Video : ImageIcon} label={sectionImage.dataset.editVideo ? "Change image or video" : "Change image"} onClick={() => post(imageMessage(sectionImage))} />}
      {TOGGLEABLE.has(sectionId) && <Tool icon={EyeOff} label="Hide section" onClick={() => post({ type: "landing-edit:section", section: sectionId, action: "hide" })} />}
      <Tool icon={Settings2} label="Section settings" onClick={() => post({ type: "landing-edit:section", section: sectionId, action: "settings" })} />
    </SectionChip>}

    {anchor && !editing && <Toolbar el={anchor}>
      {text && <Tool icon={Pencil} label="Edit text" text onClick={() => start(text)} />}
      {image && !text && <Tool icon={image.dataset.editVideo ? Video : ImageIcon} label={image.dataset.editVideo ? "Change image or video" : "Replace image"} text onClick={() => post(imageMessage(image))} />}
      {product && <Tool icon={Pencil} label="Edit product" text onClick={() => post({ type: "landing-edit:product", id: product.dataset.editProduct ?? "" })} />}
      {itemList && itemIndex >= 0 && <>
        {(text || image) && <Divider />}
        <span style={{ padding: "0 4px", opacity: 0.75 }}>{item?.dataset.editLabel} {itemIndex + 1}</span>
        <Tool icon={ArrowUp} label="Move up" onClick={() => post({ type: "landing-edit:item", list: itemList, index: itemIndex, action: "up" })} />
        <Tool icon={ArrowDown} label="Move down" onClick={() => post({ type: "landing-edit:item", list: itemList, index: itemIndex, action: "down" })} />
        <Tool icon={Copy} label="Duplicate" onClick={() => post({ type: "landing-edit:item", list: itemList, index: itemIndex, action: "duplicate" })} />
        <Tool icon={Plus} label="Add after" onClick={() => post({ type: "landing-edit:item", list: itemList, index: itemIndex, action: "add" })} />
        <Tool icon={Settings2} label="More options" onClick={() => post({ type: "landing-edit:item", list: itemList, index: itemIndex, action: "details" })} />
        <Tool icon={Trash2} label="Remove" danger onClick={() => { hoverRef.current = {}; setHover({}); post({ type: "landing-edit:item", list: itemList, index: itemIndex, action: "remove" }); }} />
      </>}
    </Toolbar>}

    {editing && <Hint el={editing} multiline={editing.hasAttribute("data-edit-multiline")} />}
  </div>, document.body);
}

function Outline({ el, color, dashed = false }: { el: HTMLElement; color: string; dashed?: boolean }) {
  const r = el.getBoundingClientRect();
  return <div style={{ position: "fixed", left: r.left - 3, top: r.top - 3, width: r.width + 6, height: r.height + 6, border: `${dashed ? 1.5 : 2}px ${dashed ? "dashed" : "solid"} ${color}`, borderRadius: 6 }} />;
}

/** Fixed-position holder with a transparent margin, so the toolbar keeps hover across small gaps. */
function Bridge({ top, left, right, anchor = false, children }: { top: number; left?: number; right?: number; anchor?: boolean; children: React.ReactNode }) {
  return <div {...(anchor ? { "data-anchor-toolbar": "" } : {})} style={{ position: "fixed", top: top - BRIDGE, ...(left !== undefined ? { left: left - BRIDGE } : { right: (right ?? 0) - BRIDGE }), padding: BRIDGE, pointerEvents: "auto" }}>{children}</div>;
}

const BAR: React.CSSProperties = { display: "flex", alignItems: "center", gap: 2, padding: 3, background: "#111827", color: "#fff", borderRadius: 10, fontSize: 12, lineHeight: "16px", boxShadow: "0 6px 20px rgba(0,0,0,.25)", pointerEvents: "auto", whiteSpace: "nowrap" };

function Toolbar({ el, children }: { el: HTMLElement; children: React.ReactNode }) {
  const r = el.getBoundingClientRect();
  const top = r.top > 46 ? r.top - 40 : Math.min(r.bottom + 6, window.innerHeight - 40);
  return <Bridge anchor top={top} left={Math.max(6, Math.min(r.left, window.innerWidth - 330))}><div role="toolbar" aria-label="Edit content" style={BAR}>{children}</div></Bridge>;
}

function SectionChip({ el, children }: { el: HTMLElement; children: React.ReactNode }) {
  const r = el.getBoundingClientRect();
  // Stays in view while the section is taller than the screen.
  const top = Math.min(Math.max(r.top + 8, 8), r.bottom - 44);
  return <Bridge top={top} right={Math.max(6, window.innerWidth - r.right + 8)}><div role="toolbar" aria-label="Section" style={{ ...BAR, background: BLUE }}>{children}</div></Bridge>;
}

function Hint({ el, multiline }: { el: HTMLElement; multiline: boolean }) {
  const r = el.getBoundingClientRect();
  const top = r.bottom + 8 < window.innerHeight - 30 ? r.bottom + 8 : r.top - 34;
  return <div style={{ ...BAR, position: "fixed", top, left: Math.max(6, r.left), padding: "5px 9px", pointerEvents: "none", background: BLUE }}>
    {multiline ? "⌘/Ctrl + Enter to save · Esc to cancel" : "Enter to save · Esc to cancel"}
  </div>;
}

function Divider() {
  return <span aria-hidden="true" style={{ width: 1, height: 18, background: "rgba(255,255,255,.2)", margin: "0 3px" }} />;
}

function Tool({ icon: Icon, label, onClick, text = false, danger = false }: { icon: React.ComponentType<{ size?: number }>; label: string; onClick: () => void; text?: boolean; danger?: boolean }) {
  return <button
    type="button"
    title={label}
    aria-label={label}
    onMouseDown={(event) => event.preventDefault()}
    onClick={(event) => { event.stopPropagation(); onClick(); }}
    style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 28, minWidth: 28, justifyContent: "center", padding: text ? "0 9px" : 0, border: 0, borderRadius: 7, background: "transparent", color: danger ? "#fca5a5" : "inherit", cursor: "pointer", font: "inherit" }}
    onMouseEnter={(event) => { event.currentTarget.style.background = "rgba(255,255,255,.14)"; }}
    onMouseLeave={(event) => { event.currentTarget.style.background = "transparent"; }}
  >
    <Icon size={14} />{text && <span>{label}</span>}
  </button>;
}
