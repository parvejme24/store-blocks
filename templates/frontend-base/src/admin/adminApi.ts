import { baseApi } from "@/store/baseApi";
import type { LandingContent, LandingRecord } from "@/lib/landing-content.schema";

type ApiEnvelope<T> = { success: boolean; data: T };

/**
 * Live Admin RTK Query endpoints injected into `baseApi`.
 * Used when `NEXT_PUBLIC_DEMO_MODE !== "true"` so the dashboard reads and
 * writes real database records across Overview, Catalog, Sales, People,
 * Settings, and Landing Content.
 */
export const adminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminProducts: builder.query<ApiEnvelope<{ items: Record<string, unknown>[]; total: number }>, { page?: number; limit?: number; q?: string } | void>({
      query: (params) => ({
        url: "/api/products",
        params: params || { page: 1, limit: 50 }
      }),
      providesTags: ["Product"]
    }),
    createAdminProduct: builder.mutation<ApiEnvelope<Record<string, unknown>>, Record<string, unknown>>({
      query: (body) => ({ url: "/api/products", method: "POST", body }),
      invalidatesTags: ["Product"]
    }),
    updateAdminProduct: builder.mutation<ApiEnvelope<Record<string, unknown>>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/products/${encodeURIComponent(id)}`, method: "PATCH", body }),
      invalidatesTags: ["Product"]
    }),
    deleteAdminProduct: builder.mutation<ApiEnvelope<unknown>, string>({
      query: (id) => ({ url: `/api/products/${encodeURIComponent(id)}`, method: "DELETE" }),
      invalidatesTags: ["Product"]
    }),
    getAdminCategories: builder.query<ApiEnvelope<{ items: Record<string, unknown>[] }>, void>({
      query: () => "/api/categories?limit=100",
      providesTags: ["Category"]
    }),
    getAdminBrands: builder.query<ApiEnvelope<{ items: Record<string, unknown>[] }>, void>({
      query: () => "/api/brands?limit=100",
      providesTags: ["Brand"]
    }),
    getAdminOrders: builder.query<ApiEnvelope<{ items: Record<string, unknown>[]; total: number }>, { page?: number; limit?: number; status?: string } | void>({
      query: (params) => ({ url: "/api/orders", params: params || { page: 1, limit: 50 } }),
      providesTags: ["Order"]
    }),
    updateAdminOrderStatus: builder.mutation<ApiEnvelope<Record<string, unknown>>, { id: string; status: string }>({
      query: ({ id, status }) => ({
        url: `/api/orders/${encodeURIComponent(id)}/status`,
        method: "PATCH",
        body: { status }
      }),
      invalidatesTags: ["Order"]
    }),
    getAdminCustomers: builder.query<ApiEnvelope<{ items: Record<string, unknown>[]; total: number }>, void>({
      query: () => "/api/users?limit=100",
      providesTags: ["User"]
    }),
    getAdminSettings: builder.query<ApiEnvelope<Record<string, unknown>>, void>({
      query: () => "/api/settings",
      providesTags: ["Settings"]
    }),
    updateAdminSettings: builder.mutation<ApiEnvelope<Record<string, unknown>>, Record<string, unknown>>({
      query: (body) => ({ url: "/api/settings", method: "PATCH", body }),
      invalidatesTags: ["Settings"]
    }),
    getLandingDraft: builder.query<ApiEnvelope<LandingRecord>, string>({
      query: (id) => `/api/storefront/landing/${encodeURIComponent(id)}/draft`,
      providesTags: ["Settings"]
    }),
    saveLandingDraft: builder.mutation<ApiEnvelope<LandingRecord>, { id: string; content: LandingContent; revision: number }>({
      query: ({ id, content, revision }) => ({
        url: `/api/storefront/landing/${encodeURIComponent(id)}`,
        method: "PATCH",
        body: { content, revision }
      }),
      invalidatesTags: ["Settings"]
    }),
    publishLanding: builder.mutation<ApiEnvelope<LandingRecord>, { id: string; revision: number }>({
      query: ({ id, revision }) => ({
        url: `/api/storefront/landing/${encodeURIComponent(id)}/publish`,
        method: "POST",
        body: { revision }
      }),
      invalidatesTags: ["Settings"]
    })
  }),
  overrideExisting: false
});

export const {
  useGetAdminProductsQuery,
  useCreateAdminProductMutation,
  useUpdateAdminProductMutation,
  useDeleteAdminProductMutation,
  useGetAdminCategoriesQuery,
  useGetAdminBrandsQuery,
  useGetAdminOrdersQuery,
  useUpdateAdminOrderStatusMutation,
  useGetAdminCustomersQuery,
  useGetAdminSettingsQuery,
  useUpdateAdminSettingsMutation,
  useGetLandingDraftQuery,
  useSaveLandingDraftMutation,
  usePublishLandingMutation
} = adminApi;
