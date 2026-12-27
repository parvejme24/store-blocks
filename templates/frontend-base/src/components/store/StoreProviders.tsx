"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { apiGet, apiPost, apiSend } from "@/lib/api";
import {
  addItem as reduxAddItem,
  clearCart as reduxClearCart,
  hydrateCart as reduxHydrateCart,
  loadCartFromStorage,
  removeItem as reduxRemoveItem,
  saveCartToStorage,
  syncGuestCartOnLogin,
  updateQuantity as reduxUpdateQuantity
} from "@/store/cartSlice";
import type { TemplateProduct } from "@/templates/types";

/* ---------- Base path: keeps product links inside the current theme site ---------- */

const BasePathContext = createContext("");
const ShoppingHrefContext = createContext("/products");
export function useShoppingHref() { return useContext(ShoppingHrefContext); }

/** "" for the main store, "/themes/<id>" for a theme's own site. */
export function useStoreBasePath() {
  return useContext(BasePathContext);
}

/* ---------- Demo cart: one per theme, kept in this browser only ---------- */

export type CartLine = { product: TemplateProduct; quantity: number };

type CartContextValue = {
  /** False until the saved cart has been read, so the first render matches the server. */
  ready: boolean;
  lines: CartLine[];
  count: number;
  subtotalMinor: number;
  addItem: (product: TemplateProduct, quantity?: number) => void | Promise<boolean>;
  setQuantity: (productId: string, quantity: number) => void | Promise<boolean>;
  removeItem: (productId: string) => void | Promise<boolean>;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

/** Cart state for the current theme. Throws if used outside StoreProviders. */
export function useDemoCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useDemoCart must be used inside StoreProviders");
  return value;
}

/** Cart state, or null outside StoreProviders (for components that also render elsewhere). */
export function useOptionalDemoCart(): CartContextValue | null {
  return useContext(CartContext);
}

/** Saved cart line. The product is stored as a snapshot, so the cart works for any catalogue. */
type StoredItem = { id: string; quantity: number; product: TemplateProduct };

function storageKey(themeId: string) {
  return `storeblocks-cart-${themeId}`;
}

function readStored(themeId: string): StoredItem[] {
  try {
    const raw = window.localStorage.getItem(storageKey(themeId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredItem =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as StoredItem).id === "string" &&
        typeof (item as StoredItem).quantity === "number" &&
        typeof (item as StoredItem).product?.priceMinor === "number"
    );
  } catch {
    // Storage can be blocked or the value corrupt. Start with an empty cart.
    return [];
  }
}

function writeStored(themeId: string, items: StoredItem[]) {
  try {
    window.localStorage.setItem(storageKey(themeId), JSON.stringify(items));
  } catch {
    // Ignore storage errors; the cart still works for this visit.
  }
}

/** Quantity is at least 1 and never above the product's stock (when stock is known). */
function clampQuantity(quantity: number, product: TemplateProduct | undefined) {
  const max = product?.stock !== undefined && product.stock > 0 ? product.stock : 99;
  return Math.min(Math.max(Math.floor(quantity), 1), max);
}

/* ---------- Demo wishlist: one per theme, kept in this browser only ---------- */

type WishlistContextValue = {
  /** False until the saved wishlist has been read, so the first render matches the server. */
  ready: boolean;
  items: TemplateProduct[];
  count: number;
  has: (productId: string) => boolean;
  /** Adds the product, or removes it if it is already saved. */
  toggle: (product: TemplateProduct) => void;
  remove: (productId: string) => void;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

/** Wishlist state, or null outside StoreProviders. */
export function useOptionalWishlist(): WishlistContextValue | null {
  return useContext(WishlistContext);
}

function wishlistKey(themeId: string) {
  return `storeblocks-wishlist-${themeId}`;
}

function readWishlist(themeId: string): TemplateProduct[] {
  try {
    const raw = window.localStorage.getItem(wishlistKey(themeId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TemplateProduct =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as TemplateProduct).id === "string" &&
        typeof (item as TemplateProduct).priceMinor === "number"
    );
  } catch {
    return [];
  }
}

function writeWishlist(themeId: string, items: TemplateProduct[]) {
  try {
    window.localStorage.setItem(wishlistKey(themeId), JSON.stringify(items));
  } catch {
    // Ignore storage errors; the wishlist still works for this visit.
  }
}

/**
 * Saved cart and wishlist lines are product snapshots. Refresh them from the current
 * catalogue so a product's image, name and price stay current after the store changes.
 */
function refreshSnapshot(product: TemplateProduct, catalog: TemplateProduct[]): TemplateProduct {
  const current = catalog.find((item) => item.id === product.id);
  if (!current) return product;
  const { name, slug, priceMinor, compareAtPriceMinor, currency, category, stock, imageUrl, imageAlt } = current;
  return { ...product, name, slug, priceMinor, compareAtPriceMinor, currency, category, stock, imageUrl, imageAlt };
}

function DemoStoreProviders({
  basePath,
  themeId,
  catalog = [],
  children
}: {
  basePath: string;
  themeId: string;
  /** Products this demo store sells, used to refresh saved snapshots. */
  catalog?: TemplateProduct[];
  children: React.ReactNode;
}) {
  const dispatch = useDispatch();
  const [stored, setStored] = useState<StoredItem[]>([]);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<TemplateProduct[]>([]);

  // Read the catalogue through a ref so a new array each render does not reload storage.
  const catalogRef = useRef(catalog);
  useEffect(() => { catalogRef.current = catalog; }, [catalog]);

  useEffect(() => {
    const products = catalogRef.current;
    const lines = readStored(themeId).map((item) => ({ ...item, product: refreshSnapshot(item.product, products) }));
    const wishlistItems = readWishlist(themeId).map((product) => refreshSnapshot(product, products));
    writeStored(themeId, lines);
    writeWishlist(themeId, wishlistItems);
    setStored(lines);
    dispatch(
      reduxHydrateCart(
        lines.map((item) => ({
          productId: item.product.id,
          name: item.product.name,
          priceMinor: item.product.priceMinor,
          currency: item.product.currency,
          imageUrl: item.product.imageUrl,
          quantity: item.quantity
        }))
      )
    );
    setSaved(wishlistItems);
    setReady(true);
  }, [themeId, dispatch]);

  const wishlist = useMemo<WishlistContextValue>(() => {
    const commitSaved = (next: TemplateProduct[]) => {
      setSaved(next);
      writeWishlist(themeId, next);
    };
    return {
      ready,
      items: saved,
      count: saved.length,
      has: (productId) => saved.some((item) => item.id === productId),
      toggle: (product) =>
        commitSaved(
          saved.some((item) => item.id === product.id)
            ? saved.filter((item) => item.id !== product.id)
            : [...saved, product]
        ),
      remove: (productId) => commitSaved(saved.filter((item) => item.id !== productId))
    };
  }, [ready, saved, themeId]);

  const commit = useCallback(
    (update: StoredItem[] | ((previous: StoredItem[]) => StoredItem[])) => {
      setStored((previous) => {
        const next = typeof update === "function" ? update(previous) : update;
        writeStored(themeId, next);
        return next;
      });
    },
    [themeId]
  );

  const lines = useMemo<CartLine[]>(
    () => stored.map((item) => ({ product: item.product, quantity: clampQuantity(item.quantity, item.product) })),
    [stored]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      ready,
      lines,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotalMinor: lines.reduce((sum, line) => sum + line.product.priceMinor * line.quantity, 0),
      addItem: (product, quantity = 1) => {
        dispatch(
          reduxAddItem({
            productId: product.id,
            name: product.name,
            priceMinor: product.priceMinor,
            currency: product.currency,
            imageUrl: product.imageUrl,
            quantity
          })
        );
        commit((previous) => {
          const current = previous.find((item) => item.id === product.id);
          const nextQty = clampQuantity((current?.quantity ?? 0) + quantity, product);
          return current
            ? previous.map((item) => (item.id === product.id ? { ...item, quantity: nextQty } : item))
            : [...previous, { id: product.id, quantity: nextQty, product }];
        });
      },
      setQuantity: (productId, quantity) => {
        dispatch(reduxUpdateQuantity({ productId, quantity }));
        commit(
          stored.map((item) => (item.id === productId ? { ...item, quantity: clampQuantity(quantity, item.product) } : item))
        );
      },
      removeItem: (productId) => {
        dispatch(reduxRemoveItem({ productId }));
        commit((previous) => previous.filter((item) => item.id !== productId));
      },
      clear: () => {
        dispatch(reduxClearCart());
        commit([]);
      }
    }),
    [ready, lines, stored, commit, dispatch]
  );

  return (
    <BasePathContext.Provider value={basePath}>
      <CartContext.Provider value={value}>
        <WishlistContext.Provider value={wishlist}>{children}</WishlistContext.Provider>
      </CartContext.Provider>
    </BasePathContext.Provider>
  );
}


/** Live storefront cart is persisted on the API; signed-in wishlists sync to the account. */
function LiveStoreProviders({ children, themeId }: { children: React.ReactNode; themeId: string }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [saved, setSaved] = useState<TemplateProduct[]>([]);
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const queue = useRef(Promise.resolve());

  const refreshCart = useCallback(async () => {
    const guestItems = loadCartFromStorage();
    if (guestItems.length > 0) {
      const merged = await syncGuestCartOnLogin(guestItems);
      if (merged) saveCartToStorage([]);
    }
    const result = await apiGet<CartLine[]>("/api/cart/products");
    if (!result.ok) { setError(result.message); return false; }
    setLines(result.data); return true;
  }, []);
  const refreshWishlist = useCallback(async () => {
    const result = await apiGet<TemplateProduct[]>("/api/wishlist/products");
    if (result.ok) {
      setSignedIn(true); setSaved(result.data);
      const guestItems = readWishlist(themeId);
      if (guestItems.length) {
        const merged = await apiPost("/api/wishlist/merge", { productIds: guestItems.slice(0, 100).map((item) => item.id) });
        if (merged.ok) {
          writeWishlist(themeId, []);
          const updated = await apiGet<TemplateProduct[]>("/api/wishlist/products");
          if (updated.ok) setSaved(updated.data); else setError(updated.message);
        } else setError(merged.message);
      }
    }
    else if (result.status === 401) { setSignedIn(false); setSaved(readWishlist(themeId)); }
    else setError(result.message);
  }, [themeId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      await Promise.all([refreshCart(), refreshWishlist()]);
      if (active) setReady(true);
    };
    void load();
    const refresh = () => { void load(); };
    window.addEventListener("store-auth-changed", refresh);
    return () => { active = false; window.removeEventListener("store-auth-changed", refresh); };
  }, [refreshCart, refreshWishlist]);

  const mutateCart = useCallback((path: string, body: unknown, method: "POST" | "PATCH" | "DELETE" = "POST"): Promise<boolean> => {
    let success = false;
    const task = queue.current.then(async () => {
      setError("");
      const result = await apiSend(path, body, method);
      if (!result.ok) { setError(result.message); return; }
      success = await refreshCart();
    });
    queue.current = task.catch(() => { setError("Unable to update your cart. Please try again."); });
    return queue.current.then(() => success);
  }, [refreshCart]);

  const cart = useMemo<CartContextValue>(() => ({
    ready, lines, count: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotalMinor: lines.reduce((sum, line) => sum + line.product.priceMinor * line.quantity, 0),
    addItem: (product, quantity = 1) => mutateCart("/api/cart/items", { productId: product.id, quantity }),
    setQuantity: (productId, quantity) => mutateCart("/api/cart/items", { productId, quantity }, "PATCH"),
    removeItem: (productId) => mutateCart("/api/cart/items", { productId, quantity: 0 }, "PATCH"),
    clear: () => { void mutateCart("/api/cart", undefined, "DELETE"); }
  }), [ready, lines, mutateCart]);

  const wishlist = useMemo<WishlistContextValue>(() => {
    const toggle = async (product: TemplateProduct) => {
      if (!signedIn) {
        const next = saved.some((item) => item.id === product.id) ? saved.filter((item) => item.id !== product.id) : [...saved, product];
        setSaved(next); writeWishlist(themeId, next); return;
      }
      const result = await apiPost("/api/wishlist/toggle", { productId: product.id });
      if (!result.ok) { setError(result.message); return; }
      await refreshWishlist();
    };
    return { ready, items: saved, count: saved.length, has: (id) => saved.some((item) => item.id === id), toggle,
      remove: (id) => { const product = saved.find((item) => item.id === id); if (product) void toggle(product); } };
  }, [ready, saved, signedIn, themeId, refreshWishlist]);

  return (
    <BasePathContext.Provider value="">
      <CartContext.Provider value={cart}>
        <WishlistContext.Provider value={wishlist}>
          {error && <div role="alert" className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 text-sm text-destructive"><span>{error}</span><button type="button" onClick={() => setError("")} className="underline underline-offset-4">Dismiss</button></div>}
          {children}
        </WishlistContext.Provider>
      </CartContext.Provider>
    </BasePathContext.Provider>
  );
}

export function StoreProviders(props: { basePath: string; themeId: string; children: React.ReactNode; landing?: boolean; catalog?: TemplateProduct[] }) {
  const href = props.landing ? `${props.basePath || "/"}#order` : `${props.basePath}/products`;
  return <ShoppingHrefContext.Provider value={href}>{props.basePath ? <DemoStoreProviders {...props} /> : <LiveStoreProviders themeId={props.themeId}>{props.children}</LiveStoreProviders>}</ShoppingHrefContext.Provider>;
}
