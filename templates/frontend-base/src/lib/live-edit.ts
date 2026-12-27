/**
 * Markers for the dashboard's on-page editor. Storefront components tag the content they render
 * with the content path it came from (for example "page.faqs.2.question"). The attributes are inert
 * for visitors; the editor (components/store/landing/LiveEditor.tsx) reads them only inside the
 * dashboard preview, where it outlines tagged content and offers edit, add, move and remove actions.
 */

/** Text the owner can click and type over. Tag the element that holds only that text. */
export const editable = (path: string, options: { multiline?: boolean; placeholder?: string } = {}) => ({
  "data-edit": path,
  ...(options.multiline ? { "data-edit-multiline": "" } : {}),
  "data-edit-placeholder": options.placeholder ?? "Add text"
});

/** One entry of a list in the content, such as a FAQ or a review. */
export const editableItem = (list: string, index: number, label: string) => ({ "data-edit-item": list, "data-edit-index": String(index), "data-edit-label": label });

/** An image the owner can replace; `videoPath` when a video can play in its place. */
export const editableImage = (path: string, altPath?: string, videoPath?: string) => ({ "data-edit-image": path, ...(altPath ? { "data-edit-alt": altPath } : {}), ...(videoPath ? { "data-edit-video": videoPath } : {}) });

/** A product card. Products are edited in the catalogue (or the demo product list), not as page text. */
export const editableProduct = (id: string) => ({ "data-edit-product": id });

/** A page section: shows its name, a hide switch and, for lists, an "add" action. */
export const editableSection = (id: string, label: string, list?: { path: string; noun: string }) => ({
  "data-edit-section": id,
  "data-edit-label": label,
  ...(list ? { "data-edit-list": list.path, "data-edit-noun": list.noun } : {})
});

/** Commands from the dashboard to the editor inside the preview. */
export type LiveEditCommand = { type: "landing-edit:start"; path: string };

/** Messages from the editor inside the preview to the dashboard. */
export type LiveEditMessage =
  | { type: "landing-edit:set"; path: string; value: string }
  | { type: "landing-edit:item"; list: string; index: number; action: "up" | "down" | "duplicate" | "remove" | "add" | "details" }
  | { type: "landing-edit:add"; list: string }
  | { type: "landing-edit:image"; path: string; alt?: string; video?: string }
  | { type: "landing-edit:product"; id: string }
  | { type: "landing-edit:section"; section: string; action: "hide" | "settings" }
  | { type: "landing-edit:key"; key: "undo" | "redo" | "save" };
