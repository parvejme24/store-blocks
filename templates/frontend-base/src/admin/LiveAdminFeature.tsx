"use client";

import { useState } from "react";
import { Loader2, Save, Trash2, AlertTriangle, Package, ShoppingCart, Users, Layers } from "lucide-react";
import type { FeatureId } from "./features";
import {
  useDeleteAdminProductMutation,
  useGetAdminCustomersQuery,
  useGetAdminOrdersQuery,
  useGetAdminProductsQuery,
  useGetAdminSettingsQuery,
  useUpdateAdminOrderStatusMutation,
  useUpdateAdminSettingsMutation
} from "./adminApi";
import { INPUT, Panel, Pill, StatCard, Table, Td, Tr, type Tone } from "./ui/primitives";
import { formatPrice } from "@/lib/format";

function LoadingBlock() {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading live data…
    </div>
  );
}

function ErrorBlock({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
      {message}
    </div>
  );
}

function LiveOverview() {
  const products = useGetAdminProductsQuery();
  const orders = useGetAdminOrdersQuery();
  const customers = useGetAdminCustomersQuery();

  if (products.isLoading || orders.isLoading || customers.isLoading) return <LoadingBlock />;
  const pItems = products.data?.data?.items ?? [];
  const lowStock = pItems.filter((p) => Number(p.stock ?? 0) <= 5).length;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
      <StatCard label="Products" value={String(products.data?.data?.total ?? pItems.length)} icon={Package} />
      <StatCard label="Orders" value={String(orders.data?.data?.total ?? orders.data?.data?.items?.length ?? 0)} icon={ShoppingCart} />
      <StatCard label="Customers" value={String(customers.data?.data?.total ?? customers.data?.data?.items?.length ?? 0)} icon={Users} />
      <StatCard label="Low stock (≤5)" value={String(lowStock)} icon={AlertTriangle} hint="Needs restocking" />
    </div>
  );
}

function LiveProducts() {
  const { data, isLoading, isError } = useGetAdminProductsQuery();
  const [deleteProduct, { isLoading: deleting }] = useDeleteAdminProductMutation();

  if (isLoading) return <LoadingBlock />;
  if (isError) return <ErrorBlock message="Could not load products. Sign in as admin and verify the API is running." />;

  const items = data?.data?.items ?? [];
  return (
    <Panel title="Products" description="Live catalogue loaded from the backend API.">
      {items.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">No products yet.</p>
      ) : (
        <Table head={["Name", "SKU", "Price", "Stock", "Status", ""]}>
          {items.map((p) => {
            const id = String(p.id ?? p._id ?? "");
            const stock = Number(p.stock ?? 0);
            const tone: Tone = stock === 0 ? "bad" : stock <= 5 ? "warn" : "good";
            return (
              <Tr key={id}>
                <Td className="font-medium">{String(p.name ?? "")}</Td>
                <Td className="font-mono text-xs text-muted-foreground">{String(p.sku ?? "—")}</Td>
                <Td className="tabular-nums">{formatPrice(Number(p.priceMinor ?? 0), String(p.currency ?? "BDT"))}</Td>
                <Td className="tabular-nums font-semibold">{stock}</Td>
                <Td><Pill tone={tone}>{stock === 0 ? "Out" : stock <= 5 ? "Low" : "In stock"}</Pill></Td>
                <Td className="text-right">
                  <button
                    type="button"
                    disabled={deleting}
                    aria-label={`Delete ${String(p.name ?? "product")}`}
                    onClick={() => void deleteProduct(id)}
                    className="rounded-lg p-2 text-destructive hover:bg-destructive/10 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Td>
              </Tr>
            );
          })}
        </Table>
      )}
    </Panel>
  );
}

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

function LiveOrders() {
  const { data, isLoading, isError } = useGetAdminOrdersQuery();
  const [updateStatus, { isLoading: updating }] = useUpdateAdminOrderStatusMutation();

  if (isLoading) return <LoadingBlock />;
  if (isError) return <ErrorBlock message="Could not load orders. Sign in as admin and verify the API is running." />;

  const items = data?.data?.items ?? [];
  return (
    <Panel title="Orders" description="Manage live order fulfillment statuses.">
      {items.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">No orders yet.</p>
      ) : (
        <Table head={["Order", "Customer", "Total", "Payment", "Status"]}>
          {items.map((o) => {
            const id = String(o.id ?? o._id ?? "");
            const customer = (o.customer as { name?: string; email?: string } | undefined) ?? {};
            return (
              <Tr key={id}>
                <Td className="font-mono text-xs font-semibold">{String(o.orderNumber ?? id)}</Td>
                <Td>
                  <p className="font-medium">{customer.name ?? "Guest"}</p>
                  <p className="text-xs text-muted-foreground">{customer.email ?? ""}</p>
                </Td>
                <Td className="tabular-nums font-semibold">{formatPrice(Number(o.totalMinor ?? 0), String(o.currency ?? "BDT"))}</Td>
                <Td><Pill tone={o.paymentStatus === "paid" ? "good" : o.paymentStatus === "failed" ? "bad" : "warn"}>{String(o.paymentStatus ?? "unpaid")}</Pill></Td>
                <Td>
                  <select
                    disabled={updating}
                    value={String(o.status ?? "pending")}
                    onChange={(e) => void updateStatus({ id, status: e.target.value })}
                    className={`${INPUT} w-auto py-1.5 text-xs`}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </Td>
              </Tr>
            );
          })}
        </Table>
      )}
    </Panel>
  );
}

function LiveCustomers() {
  const { data, isLoading, isError } = useGetAdminCustomersQuery();

  if (isLoading) return <LoadingBlock />;
  if (isError) return <ErrorBlock message="Could not load customers. Sign in as admin and verify the API is running." />;

  const items = data?.data?.items ?? [];
  return (
    <Panel title="Customers" description="Registered users loaded from the backend API.">
      {items.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">No users yet.</p>
      ) : (
        <Table head={["Name", "Email", "Role", "Status"]}>
          {items.map((u) => (
            <Tr key={String(u.id ?? u._id)}>
              <Td className="font-medium">{String(u.name ?? "")}</Td>
              <Td className="text-muted-foreground">{String(u.email ?? "")}</Td>
              <Td><Pill tone={u.role === "admin" ? "info" : "neutral"}>{String(u.role ?? "customer")}</Pill></Td>
              <Td><Pill tone={u.isActive ? "good" : "bad"}>{u.isActive ? "Active" : "Inactive"}</Pill></Td>
            </Tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

function LiveSettings() {
  const { data, isLoading, isError } = useGetAdminSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateAdminSettingsMutation();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  if (isLoading) return <LoadingBlock />;
  if (isError) return <ErrorBlock message="Could not load settings. Sign in as admin and verify the API is running." />;

  const current = (data?.data ?? {}) as Record<string, unknown>;
  const getVal = (key: string) => draft[key] ?? String(current[key] ?? "");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const payload: Record<string, unknown> = {
      storeName: getVal("storeName"),
      email: getVal("email"),
      phone: getVal("phone"),
      currency: getVal("currency").toUpperCase(),
      theme: getVal("theme") || "minimal"
    };
    const brandColor = getVal("brandColor").trim();
    if (brandColor) payload.brandColor = brandColor;
    const res = await updateSettings(payload);
    if ("data" in res) setSaved(true);
  }

  return (
    <Panel title="Store settings" description="Changes are saved directly to your database via PATCH /api/settings.">
      <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Store name
          <input value={getVal("storeName")} onChange={(e) => setDraft({ ...draft, storeName: e.target.value })} className={INPUT} />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Contact email
          <input type="email" value={getVal("email")} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className={INPUT} />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Phone
          <input value={getVal("phone")} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={INPUT} />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Currency (3-letter code)
          <input maxLength={3} value={getVal("currency")} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} className={INPUT} />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Storefront theme
          <select value={getVal("theme") || "minimal"} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} className={INPUT}>
            <option value="minimal">Minimal</option>
            <option value="bold">Bold</option>
            <option value="elegant">Elegant</option>
          </select>
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Brand color (hex, optional)
          <input placeholder="#0f172a" value={getVal("brandColor")} onChange={(e) => setDraft({ ...draft, brandColor: e.target.value })} className={INPUT} />
        </label>
        <div className="flex items-center gap-3 pt-2 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Saving…" : "Save settings"}
          </button>
          {saved && <span className="text-xs font-medium text-emerald-600">Settings saved!</span>}
        </div>
      </form>
    </Panel>
  );
}

/** Renders live RTK-Query-powered admin panels when not in demo mode. */
export function LiveAdminFeature({ featureId }: { featureId: FeatureId }): React.ReactElement | null {
  switch (featureId) {
    case "overview":
      return <LiveOverview />;
    case "products":
    case "inventory":
      return <LiveProducts />;
    case "orders":
      return <LiveOrders />;
    case "customers":
      return <LiveCustomers />;
    case "settings":
      return <LiveSettings />;
    default:
      return (
        <div className="flex items-center gap-2 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          <Layers className="h-4 w-4 shrink-0" aria-hidden="true" /> Live view uses the default API list below.
        </div>
      );
  }
}
