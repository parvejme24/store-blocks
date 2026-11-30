/**
 * Light/dark switching is limited to a "theme scope": an element with `data-theme-scope`.
 * Only the StoreBlocks landing page (/) and the docs (/docs) render one, so the storefront,
 * every store theme and the admin dashboard always stay light.
 */
export type ScopeTheme = "light" | "dark";

/** localStorage key that remembers the visitor's choice. */
export const THEME_STORAGE_KEY = "storeblocks-theme";

export function readStoredTheme(): ScopeTheme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null; // storage blocked (private mode, disabled cookies)
  }
}

export function storeTheme(theme: ScopeTheme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still applies for this page view.
  }
}

/**
 * Runs before first paint inside the scope element, so a saved dark choice does not flash light.
 * Light is the default when nothing is saved.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var s=document.currentScript&&document.currentScript.parentElement;if(!s)return;var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY
)});if(t==="dark"||t==="light")s.setAttribute("data-theme",t);}catch(e){}})();`;
