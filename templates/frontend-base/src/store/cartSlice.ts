import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { apiSend } from "@/lib/api";

export type CartItem = {
  productId: string;
  variantId?: string;
  name: string;
  priceMinor: number;
  currency: string;
  imageUrl?: string;
  quantity: number;
};

export type CartState = {
  items: CartItem[];
  synced: boolean;
};

const STORAGE_KEY = "storeblocks_cart_v1";

export function loadCartFromStorage(key = STORAGE_KEY): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCartToStorage(items: CartItem[], key = STORAGE_KEY): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

const initialState: CartState = {
  items: [],
  synced: false
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    hydrateCart(state, action: PayloadAction<CartItem[]>) {
      state.items = action.payload;
    },
    addItem(state, action: PayloadAction<CartItem>) {
      const incoming = action.payload;
      const existing = state.items.find(
        (item) => item.productId === incoming.productId && item.variantId === incoming.variantId
      );
      if (existing) {
        existing.quantity += incoming.quantity;
      } else {
        state.items.push(incoming);
      }
      saveCartToStorage(state.items);
    },
    updateQuantity(
      state,
      action: PayloadAction<{ productId: string; variantId?: string; quantity: number }>
    ) {
      const { productId, variantId, quantity } = action.payload;
      if (quantity <= 0) {
        state.items = state.items.filter(
          (item) => !(item.productId === productId && item.variantId === variantId)
        );
      } else {
        const target = state.items.find(
          (item) => item.productId === productId && item.variantId === variantId
        );
        if (target) target.quantity = quantity;
      }
      saveCartToStorage(state.items);
    },
    removeItem(state, action: PayloadAction<{ productId: string; variantId?: string }>) {
      const { productId, variantId } = action.payload;
      state.items = state.items.filter(
        (item) => !(item.productId === productId && item.variantId === variantId)
      );
      saveCartToStorage(state.items);
    },
    clearCart(state) {
      state.items = [];
      saveCartToStorage(state.items);
    },
    markSynced(state, action: PayloadAction<boolean>) {
      state.synced = action.payload;
    }
  }
});

/**
 * Merges guest cart items into the authenticated customer's server cart.
 * Returns true if the merge succeeded.
 */
export async function syncGuestCartOnLogin(items: CartItem[]): Promise<boolean> {
  if (items.length === 0) return true;
  const result = await apiSend("/api/cart/merge-guest", {
    items: items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity
    }))
  });
  return result.ok;
}

export const { hydrateCart, addItem, updateQuantity, removeItem, clearCart, markSynced } =
  cartSlice.actions;
export const cartReducer = cartSlice.reducer;
