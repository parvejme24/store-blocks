/** Public API address. Set in frontend/.env.local (NEXT_PUBLIC_API_URL). */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

let refreshing: Promise<boolean> | null = null;

/** Retry an expired customer session once, sharing refresh requests across callers. */
async function fetchWithSession(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`${API_URL}${path}`, init);
  if (response.status !== 401 || path.startsWith("/api/auth/")) return response;
  if (!refreshing) {
    refreshing = fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}"
    }).then((result) => result.ok).catch(() => false).finally(() => { refreshing = null; });
  }
  return await refreshing ? fetch(`${API_URL}${path}`, init) : response;
}

/**
 * Browser-side GET for dashboards. Accepts either { data } or a bare array/object.
 * Errors are returned as values so pages can show a clear message instead of crashing.
 */
export async function apiGet<T = unknown>(path: string): Promise<ApiResult<T>> {
  try {
    const res = await fetchWithSession(path, {
      headers: { Accept: "application/json" },
      credentials: "include"
    });
    if (!res.ok) {
      const signIn = res.status === 401 || res.status === 403;
      return {
        ok: false,
        status: res.status,
        message: signIn ? "Sign in to view this data." : `The API returned an error (${res.status}).`
      };
    }
    const body = (await res.json()) as { data?: T } | T;
    const data = (body && typeof body === "object" && "data" in body ? (body as { data?: T }).data : body) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, message: "The store’s server could not be reached. Please try again in a moment." };
  }
}

/**
 * Browser-side POST with a JSON body. Returns the API's own error message when there is one
 * (e.g. "Product not available"), so checkout can show it to the shopper.
 */
export async function apiSend<T = unknown>(path: string, body: unknown, method: "POST" | "PATCH" | "DELETE" = "POST"): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetchWithSession(path, {
      method,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    return { ok: false, status: 0, message: "The store's server could not be reached. Please try again in a moment." };
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // Non-JSON reply; fall through to a generic message.
  }
  if (!res.ok) {
    const apiMessage = (json as { error?: { message?: unknown } } | null)?.error?.message;
    return { ok: false, status: res.status, message: typeof apiMessage === "string" ? apiMessage : `The server returned an error (${res.status}).` };
  }
  const data = (json && typeof json === "object" && "data" in json ? (json as { data: T }).data : json) as T;
  return { ok: true, data };
}

export function apiPost<T = unknown>(path: string, body: unknown): Promise<ApiResult<T>> {
  return apiSend<T>(path, body);
}
