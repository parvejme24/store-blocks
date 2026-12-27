import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError
} from "@reduxjs/toolkit/query/react";

const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const rawBaseQuery = fetchBaseQuery({
  baseUrl,
  credentials: "include"
});

let refreshPromise: Promise<boolean> | null = null;

/**
 * Wraps fetchBaseQuery with automatic single-retry token refresh on 401 responses.
 * Concurrent 401s share one refresh request to avoid duplicate token rotations.
 */
const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === "string" ? args : args.url;

  if (result.error?.status === 401 && !url.startsWith("/api/auth/")) {
    if (!refreshPromise) {
      refreshPromise = Promise.resolve(
        rawBaseQuery(
          { url: "/api/auth/refresh", method: "POST", body: {} },
          api,
          extraOptions
        )
      )
        .then((res) => !res.error)
        .catch(() => false)
        .finally(() => {
          refreshPromise = null;
        });
    }

    const refreshed = await refreshPromise;
    if (refreshed) {
      result = await rawBaseQuery(args, api, extraOptions);
    }
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "Product",
    "Category",
    "Order",
    "User",
    "Settings",
    "Auth",
    "Cart",
    "Review",
    "Coupon",
    "Wishlist",
    "Brand"
  ],
  endpoints: () => ({})
});
