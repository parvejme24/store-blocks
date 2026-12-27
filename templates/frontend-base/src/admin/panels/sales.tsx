"use client";

import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Check, CheckCircle2, ChevronDown, Copy, Download, Eye, Minus, Pencil, Plus, PackageCheck, Printer, Send, ShoppingCart, Ticket, Trash2, Truck } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { formatDisplayDate, todayIso } from "@/lib/dates";
import { downloadCsv, toCsv } from "@/lib/csv";
import { withStatusEvent, orderTimelineSteps, type OrderStatus, type TimelineStep } from "@/lib/order-timeline";
import { COUPON_KIND_OPTIONS, describeCoupon, evaluateCoupon, type CartLine, type CouponKind, type CouponRule } from "@/lib/coupons";
import { OrderTimeline } from "@/components/store/OrderTimeline";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_OPTIONS,
  fromMinor,
  newId,
  orderSchema,
  toInt,
  toMinor,
  useEntityForm,
  couponSchema
} from "../demo/schemas";
import {
  COURIERS,
  SHIPPING_FLAT_MINOR,
  type DemoCoupon,
  type DemoDataset,
  type DemoOrder,
  type DemoOrderItem,
  type DemoShipment,
  type DemoUpdate,
  type PaymentMethod,
  type PaymentStatus,
  type ShipmentStatus
} from "../demo/dataset";
import {
  BUTTON,
  ConfirmDialog,
  EmptyState,
  Field,
  INPUT,
  Panel,
  Pill,
  RowActions,
  Sheet,
  SheetFooter,
  StatCard,
  Table,
  Td,
  TEXTAREA,
  Toggle,
  Toolbar,
  Tr,
  type Tone
} from "../ui/primitives";
import { printOrderInvoices } from "../ui/invoice";

/* ============================ Shared ============================ */

export const ORDER_TONE: Record<OrderStatus, Tone> = {
  pending: "warn",
  confirmed: "info",
  processing: "info",
  shipped: "info",
  delivered: "good",
  cancelled: "bad"
};

const ORDER_STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  pending: "border-amber-500/30 bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400",
  confirmed: "border-primary/30 bg-primary/12 text-primary hover:bg-primary/20",
  processing: "border-primary/30 bg-primary/12 text-primary hover:bg-primary/20",
  shipped: "border-sky-500/30 bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 dark:text-sky-400",
  delivered: "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400",
  cancelled: "border-destructive/30 bg-destructive/12 text-destructive hover:bg-destructive/20"
};

const ORDER_STATUS_DOT_CLASS: Record<OrderStatus, string> = {
  pending: "bg-amber-500",
  confirmed: "bg-primary",
  processing: "bg-primary",
  shipped: "bg-sky-500",
  delivered: "bg-emerald-500",
  cancelled: "bg-destructive"
};

export const PAYMENT_TONE: Record<PaymentStatus, Tone> = { unpaid: "warn", paid: "good", refunded: "neutral" };

const SHIPPED_STATES: OrderStatus[] = ["shipped", "delivered"];

/** Shipment timeline stages, in order. */
const SHIPMENT_STAGES: { key: ShipmentStatus; label: string }[] = [
  { key: "picked_up", label: "Picked up" },
  { key: "in_transit", label: "In transit" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" }
];

const SHIPMENT_LABEL: Record<ShipmentStatus, string> = {
  picked_up: "Picked up",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  returned: "Returned"
};

const SHIPMENT_TONE: Record<ShipmentStatus, Tone> = {
  picked_up: "info",
  in_transit: "info",
  out_for_delivery: "warn",
  delivered: "good",
  returned: "bad"
};

const SHIPMENT_NEXT: Partial<Record<ShipmentStatus, ShipmentStatus>> = {
  picked_up: "in_transit",
  in_transit: "out_for_delivery",
  out_for_delivery: "delivered"
};

const SHIPMENT_NOTE: Record<ShipmentStatus, string> = {
  picked_up: "Picked up",
  in_transit: "In transit between hubs",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered and paid",
  returned: "Returned to the store"
};

/** Timeline steps for a shipment, shaped like the order timeline. */
function shipmentSteps(status: ShipmentStatus, events: DemoShipment["events"]): TimelineStep[] {
  const at = (key: ShipmentStatus) => events.find((e) => e.status === key);
  if (status === "returned") {
    const returned = at("returned");
    return [
      ...SHIPMENT_STAGES.slice(0, 1).map((s) => ({ key: s.key, label: s.label, at: at(s.key)?.at, note: at(s.key)?.note, state: "done" as const })),
      { key: "returned", label: "Returned", at: returned?.at, note: returned?.note, state: "cancelled" as const }
    ];
  }
  const reached = SHIPMENT_STAGES.findIndex((s) => s.key === status);
  const last = SHIPMENT_STAGES.length - 1;
  return SHIPMENT_STAGES.map((stage, i) => {
    const state: TimelineStep["state"] = i < reached || (i === reached && reached === last) ? "done" : i === reached ? "current" : "upcoming";
    return { key: stage.key, label: stage.label, at: at(stage.key)?.at, note: at(stage.key)?.note, state };
  });
}

/** The order's status-driven timeline, shared by the drawer and the list. */
function OrderDetailTimeline({ order }: { order: DemoOrder }) {
  return <OrderTimeline steps={orderTimelineSteps(order.status, order.events)} />;
}

/* ============================ Orders ============================ */

type OrderFormValues = {
  customer: string;
  email: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  phone: string;
  address: string;
  city: string;
  shipping: string;
  discount: string;
  notes: string;
};

function nextOrderNumber(orders: DemoOrder[]): string {
  const max = orders.reduce((m, o) => {
    const n = Number(o.orderNumber.replace(/[^0-9]/g, ""));
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 1000);
  return `#${max + 1}`;
}

function nextTrackingSeed(shipments: DemoShipment[]): number {
  return shipments.reduce((max, s) => Math.max(max, Number(s.trackingCode.split("-")[1]) || 0), 70100);
}

function makeShipmentForOrder(
  order: DemoOrder,
  courier: string,
  trackingNumber: number,
  today: string,
  customTracking?: string,
  note?: string
): DemoShipment {
  const trackingCode = customTracking?.trim() || `${courier.slice(0, 2).toUpperCase()}-${trackingNumber}`;
  const cod = order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? order.totalMinor : 0;
  return {
    id: newId("ship"),
    orderId: order.id,
    orderNumber: order.orderNumber,
    courier,
    trackingCode,
    recipient: order.customer,
    phone: order.phone,
    destination: `${order.address}, ${order.city}`,
    itemsSummary: order.items.map((item) => `${item.quantity}× ${item.name}`).join(", "),
    weightGrams: 0,
    codAmountMinor: cod,
    status: "picked_up",
    events: [{ status: "picked_up", at: today, note: note?.trim() || `Assigned to ${courier}` }],
    createdAt: today
  };
}

function calcOrderTotals(items: DemoOrderItem[], shippingMinor: number, discountMinor: number, products: DemoDataset["products"]) {
  const subtotalMinor = items.reduce((s, i) => s + i.unitMinor * i.quantity, 0);
  const taxMinor = items.reduce((s, i) => {
    const rate = products.find((p) => p.id === i.productId)?.taxRate ?? 0;
    return s + Math.round((i.unitMinor * i.quantity * rate) / 100);
  }, 0);
  const totalMinor = Math.max(0, subtotalMinor - discountMinor + shippingMinor + taxMinor);
  return { subtotalMinor, taxMinor, totalMinor };
}

function OrderDetailsView({
  order,
  data,
  onEdit,
  onDelete,
  onClose
}: {
  order: DemoOrder;
  data: DemoDataset;
  onEdit: () => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const currency = order.currency || data.settings.currency;
  const shipment = data.shipments.find((s) => s.orderId === order.id);
  const codDue = order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? order.totalMinor : 0;

  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-6 px-4 py-6 sm:px-6">
        {/* Status & timeline */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Order status & timeline</h3>
            <div className="flex items-center gap-2">
              <Pill tone={PAYMENT_TONE[order.paymentStatus]}>{order.paymentStatus}</Pill>
              <Pill tone={ORDER_TONE[order.status]}>{order.status}</Pill>
            </div>
          </div>
          <div className="rounded-xl border border-border/80 bg-background/40 p-4">
            <OrderDetailTimeline order={order} />
          </div>
        </section>

        {/* Customer & delivery details */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-border/80 bg-background/40 p-4 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Customer & Delivery</h3>
            <p className="font-semibold text-foreground">{order.customer}</p>
            <p className="font-mono text-xs text-muted-foreground">{order.phone}</p>
            {order.email && <p className="text-xs text-muted-foreground">{order.email}</p>}
            <p className="pt-1 text-xs leading-relaxed text-foreground">
              {order.address}
              {order.city ? `, ${order.city}` : ""}
            </p>
          </div>
          <div className="space-y-2 rounded-xl border border-border/80 bg-background/40 p-4 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment & Courier</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Payment method</span>
              <span className="font-medium">{PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Payment status</span>
              <span className="font-medium capitalize">{order.paymentStatus}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Courier</span>
              <span className="font-medium">{shipment ? shipment.courier : "Not assigned"}</span>
            </div>
            {shipment && (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Tracking ID</span>
                  <span className="font-mono font-semibold">{shipment.trackingCode}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Shipment status</span>
                  <Pill tone={SHIPMENT_TONE[shipment.status]}>{SHIPMENT_LABEL[shipment.status]}</Pill>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Items (read-only) */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Order items</h3>
          <ul className="divide-y divide-border/70 rounded-xl border border-border/80">
            {order.items.map((item) => (
              <li key={item.productId} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {item.sku} · {item.quantity} × {formatPrice(item.unitMinor, currency)}
                  </p>
                </div>
                <span className="shrink-0 font-medium tabular-nums">{formatPrice(item.unitMinor * item.quantity, currency)}</span>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-muted/40 p-4 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatPrice(order.subtotalMinor, currency)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Discount{order.couponCode ? ` · ${order.couponCode}` : ""}</dt><dd className="tabular-nums">−{formatPrice(order.discountMinor, currency)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Shipping & tax</dt><dd className="tabular-nums">{formatPrice(order.shippingMinor + order.taxMinor, currency)}</dd></div>
            <div><dt className="text-xs font-semibold text-foreground">Total</dt><dd className="font-semibold tabular-nums">{formatPrice(order.totalMinor, currency)}</dd></div>
          </dl>
          {codDue > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm">
              <span className="font-medium text-amber-700 dark:text-amber-400">COD amount to collect</span>
              <span className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">{formatPrice(codDue, currency)}</span>
            </div>
          )}
        </section>

        {/* Internal notes */}
        {order.notes && (
          <section className="space-y-2 rounded-xl border border-border/80 bg-background/40 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Internal notes</h3>
            <p className="text-sm leading-relaxed text-foreground">{order.notes}</p>
          </section>
        )}
      </div>

      <SheetFooter>
        {onDelete && (
          <button type="button" onClick={onDelete} className={`${BUTTON.danger} sm:mr-auto`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        )}
        <button
          type="button"
          onClick={() => printOrderInvoices([order], data, `Invoice ${order.orderNumber}`)}
          className={BUTTON.secondary}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print invoice
        </button>
        <button type="button" onClick={onClose} className={BUTTON.secondary}>Close</button>
        <button type="button" onClick={onEdit} className={BUTTON.primary}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit order
        </button>
      </SheetFooter>
    </div>
  );
}

function OrderDrawer({ order, data, update, onClose, onDelete }: { order: DemoOrder; data: DemoDataset; update: DemoUpdate; onClose: () => void; onDelete?: () => void }) {
  const shipment = data.shipments.find((s) => s.orderId === order.id);
  const [items, setItems] = useState<DemoOrderItem[]>(order.items);
  const [itemError, setItemError] = useState<string | null>(null);
  const [addProductId, setAddProductId] = useState<string>(data.products[0]?.id ?? "");
  const [courier, setCourier] = useState<string>(shipment?.courier ?? COURIERS[0]);
  const [trackingCode, setTrackingCode] = useState<string>(shipment?.trackingCode ?? "");
  const [dispatchNote, setDispatchNote] = useState<string>("");

  const form = useEntityForm<OrderFormValues>(
    {
      customer: order.customer,
      email: order.email,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      phone: order.phone,
      address: order.address,
      city: order.city,
      shipping: fromMinor(order.shippingMinor),
      discount: fromMinor(order.discountMinor),
      notes: order.notes
    },
    orderSchema
  );
  const { values, errors, set } = form;
  const currency = data.settings.currency;

  const shippingMinor = Math.max(0, toMinor(values.shipping));
  const discountMinor = Math.max(0, toMinor(values.discount));
  const { subtotalMinor, taxMinor, totalMinor } = calcOrderTotals(items, shippingMinor, discountMinor, data.products);

  function addItem() {
    const product = data.products.find((p) => p.id === addProductId);
    if (!product) return;
    setItemError(null);
    setItems((cur) => {
      const idx = cur.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        return cur.map((i, k) => (k === idx ? { ...i, quantity: i.quantity + 1 } : i));
      }
      const cat = data.categories.find((c) => c.id === product.categoryId)?.name ?? "General";
      return [...cur, { productId: product.id, name: product.name, sku: product.sku, category: cat, quantity: 1, unitMinor: product.priceMinor }];
    });
  }

  function changeQty(productId: string, delta: number) {
    setItems((cur) =>
      cur
        .map((i) => (i.productId === productId ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  function setQty(productId: string, value: number) {
    if (!Number.isFinite(value) || value < 1) return;
    setItems((cur) => cur.map((i) => (i.productId === productId ? { ...i, quantity: Math.trunc(value) } : i)));
  }

  function removeItem(productId: string) {
    setItems((cur) => cur.filter((i) => i.productId !== productId));
  }

  function assignCourierNow() {
    const today = todayIso();
    update((d) => {
      const current = d.orders.find((o) => o.id === order.id);
      if (!current) return d;
      const existing = d.shipments.find((s) => s.orderId === order.id);
      const nextStatus: OrderStatus = current.status === "pending" || current.status === "confirmed" ? "shipped" : current.status;
      const updatedOrder: DemoOrder = {
        ...current,
        status: nextStatus,
        events: nextStatus === current.status ? current.events : withStatusEvent(current.events, nextStatus, today, `Sent to ${courier}`)
      };
      if (existing) {
        const finalCode = trackingCode.trim() || existing.trackingCode;
        return {
          ...d,
          orders: d.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
          shipments: d.shipments.map((s) =>
            s.id !== existing.id
              ? s
              : {
                  ...s,
                  courier,
                  trackingCode: finalCode,
                  recipient: values.customer.trim() || s.recipient,
                  phone: values.phone.trim() || s.phone,
                  destination: `${values.address.trim()}, ${values.city.trim()}`,
                  itemsSummary: items.map((i) => `${i.quantity}× ${i.name}`).join(", "),
                  codAmountMinor: values.paymentMethod === "cod" && values.paymentStatus !== "paid" ? totalMinor : 0
                }
          )
        };
      }
      const nextSeed = nextTrackingSeed(d.shipments) + 1;
      const newShipment = makeShipmentForOrder(
        { ...updatedOrder, customer: values.customer.trim(), phone: values.phone.trim(), address: values.address.trim(), city: values.city.trim(), items, totalMinor, paymentMethod: values.paymentMethod, paymentStatus: values.paymentStatus },
        courier,
        nextSeed,
        today,
        trackingCode,
        dispatchNote || `Sent to ${courier}`
      );
      newShipment.weightGrams = items.reduce((sum, i) => sum + (d.products.find((p) => p.id === i.productId)?.weightGrams ?? 0) * i.quantity, 0);
      setTrackingCode(newShipment.trackingCode);
      set("status", nextStatus);
      return {
        ...d,
        orders: d.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
        shipments: [newShipment, ...d.shipments]
      };
    });
  }

  function quickSetStatus(next: OrderStatus) {
    const today = todayIso();
    set("status", next);
    update((d) => ({
      ...d,
      orders: d.orders.map((o) =>
        o.id !== order.id
          ? o
          : {
              ...o,
              status: next,
              events: next === o.status ? o.events : withStatusEvent(o.events, next, today, `Status set to ${next}`)
            }
      ),
      shipments:
        next === "delivered"
          ? d.shipments.map((s) => (s.orderId === order.id && s.status !== "delivered" ? { ...s, status: "delivered" as ShipmentStatus } : s))
          : d.shipments
    }));
  }

  const submit = form.submit((v) => {
    if (items.length === 0) {
      setItemError("Keep at least one item in the order.");
      return;
    }
    const today = todayIso();
    const shipMinor = Math.max(0, toMinor(v.shipping));
    const discMinor = Math.max(0, toMinor(v.discount));
    const totals = calcOrderTotals(items, shipMinor, discMinor, data.products);
    update((d) => ({
      ...d,
      orders: d.orders.map((o) =>
        o.id !== order.id
          ? o
          : {
              ...o,
              customer: v.customer.trim(),
              email: v.email.trim(),
              status: v.status,
              paymentMethod: v.paymentMethod,
              paymentStatus: v.paymentStatus,
              phone: v.phone.trim(),
              address: v.address.trim(),
              city: v.city.trim(),
              items,
              subtotalMinor: totals.subtotalMinor,
              discountMinor: discMinor,
              shippingMinor: shipMinor,
              taxMinor: totals.taxMinor,
              totalMinor: totals.totalMinor,
              notes: v.notes.trim(),
              events: v.status === order.status ? o.events : withStatusEvent(o.events, v.status, today, `Status set to ${v.status}`)
            }
      ),
      shipments: d.shipments.map((s) =>
        s.orderId !== order.id
          ? s
          : {
              ...s,
              status: v.status === "delivered" ? ("delivered" as ShipmentStatus) : s.status,
              recipient: v.customer.trim(),
              phone: v.phone.trim(),
              destination: `${v.address.trim()}, ${v.city.trim()}`,
              itemsSummary: items.map((i) => `${i.quantity}× ${i.name}`).join(", "),
              codAmountMinor: v.paymentMethod === "cod" && v.paymentStatus !== "paid" ? totals.totalMinor : 0
            }
      )
    }));
    onClose();
  });

  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-7 px-4 py-6 sm:px-6">
        {/* Quick status bar */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Quick status actions</h3>
            <Pill tone={ORDER_TONE[order.status]}>{order.status}</Pill>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["confirmed", "processing", "shipped", "delivered", "cancelled"] as OrderStatus[]).map((s) => {
              const active = order.status === s;
              const label = s === "confirmed" ? "Approve / Confirm" : s.charAt(0).toUpperCase() + s.slice(1);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => quickSetStatus(s)}
                  disabled={active}
                  className={
                    active
                      ? "inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
                      : s === "cancelled"
                        ? "inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                        : "inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                  }
                >
                  {s === "confirmed" && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  {label}
                </button>
              );
            })}
          </div>
          <div className="rounded-xl border border-border/80 bg-background/40 p-4">
            <OrderDetailTimeline order={order} />
          </div>
        </section>

        {/* Courier dispatch */}
        <section className="space-y-3 rounded-xl border border-border/80 bg-background/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold">Courier & Dispatch</h3>
            </div>
            {shipment ? (
              <Pill tone={SHIPMENT_TONE[shipment.status]}>
                {shipment.courier} · {SHIPMENT_LABEL[shipment.status]}
              </Pill>
            ) : (
              <Pill tone="neutral">Not assigned</Pill>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field control>
              <Select<string>
                label="Courier"
                value={courier}
                options={COURIERS.map((c) => ({ value: c, label: c }))}
                onChange={setCourier}
              />
            </Field>
            <Field label="Tracking / Consignment ID" hint="Leave blank to auto-generate">
              <input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="e.g. ST-70125" className={INPUT} />
            </Field>
            {!shipment && (
              <Field label="Dispatch note" className="sm:col-span-2">
                <input value={dispatchNote} onChange={(e) => setDispatchNote(e.target.value)} placeholder="Optional pickup note for courier" className={INPUT} />
              </Field>
            )}
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={assignCourierNow} className={BUTTON.secondary}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {shipment ? "Update courier info" : "Add order to courier"}
            </button>
          </div>
        </section>

        {/* Editable items */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Order items</h3>
            <span className="text-xs text-muted-foreground">Edit quantities, remove, or add products manually</span>
          </div>
          {itemError && <p className="text-xs font-medium text-destructive">{itemError}</p>}
          <ul className="divide-y divide-border/70 rounded-xl border border-border/80">
            {items.map((item) => (
              <li key={item.productId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {item.sku} · {formatPrice(item.unitMinor, currency)} each
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => changeQty(item.productId, -1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/80 text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label={`Decrease quantity of ${item.name}`}
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => setQty(item.productId, Number(e.target.value))}
                    className="h-7 w-12 rounded-md border border-border/80 bg-background text-center text-xs tabular-nums"
                    aria-label={`Quantity of ${item.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => changeQty(item.productId, 1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/80 text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label={`Increase quantity of ${item.name}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <span className="w-20 shrink-0 text-right tabular-nums font-medium">{formatPrice(item.unitMinor * item.quantity, currency)}</span>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {data.products.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Select<string>
                  label="Add product to order"
                  value={addProductId}
                  options={data.products.map((p) => ({ value: p.id, label: `${p.name} (${formatPrice(p.priceMinor, currency)})` }))}
                  onChange={setAddProductId}
                />
              </div>
              <button type="button" onClick={addItem} className={BUTTON.secondary}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add item
              </button>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-muted/40 p-4 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatPrice(subtotalMinor, currency)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Discount{order.couponCode ? ` · ${order.couponCode}` : ""}</dt><dd className="tabular-nums">−{formatPrice(discountMinor, currency)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Shipping and tax</dt><dd className="tabular-nums">{formatPrice(shippingMinor + taxMinor, currency)}</dd></div>
            <div><dt className="text-xs font-semibold text-foreground">Total</dt><dd className="font-semibold tabular-nums">{formatPrice(totalMinor, currency)}</dd></div>
          </dl>
        </section>

        {/* Manual order details form */}
        <form id="order-form" onSubmit={submit} noValidate className="space-y-4">
          <h3 className="text-sm font-semibold">Order & customer details</h3>
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            <Field label="Customer name" error={errors.customer}>
              <input value={values.customer} onChange={(e) => set("customer", e.target.value)} className={INPUT} aria-invalid={!!errors.customer} />
            </Field>
            <Field label="Customer email" error={errors.email}>
              <input value={values.email} onChange={(e) => set("email", e.target.value)} className={INPUT} aria-invalid={!!errors.email} />
            </Field>
            <Field label="Customer phone" error={errors.phone}>
              <input value={values.phone} onChange={(e) => set("phone", e.target.value)} className={INPUT} aria-invalid={!!errors.phone} />
            </Field>
            <Field label="City" error={errors.city}>
              <input value={values.city} onChange={(e) => set("city", e.target.value)} className={INPUT} aria-invalid={!!errors.city} />
            </Field>
            <Field control>
              <Select<OrderStatus>
                label="Order status"
                value={values.status}
                options={ORDER_STATUS_OPTIONS.map((o) => ({ value: o.value as OrderStatus, label: o.label }))}
                onChange={(v) => set("status", v)}
              />
            </Field>
            <Field control>
              <Select<PaymentMethod>
                label="Payment method"
                value={values.paymentMethod}
                options={[
                  { value: "cod", label: "Cash on delivery" },
                  { value: "sslcommerz", label: "SSLCommerz" },
                  { value: "stripe", label: "Card (Stripe)" }
                ]}
                onChange={(v) => set("paymentMethod", v)}
              />
            </Field>
            <Field control>
              <Select<PaymentStatus>
                label="Payment status"
                value={values.paymentStatus}
                options={PAYMENT_STATUS_OPTIONS.map((o) => ({ value: o.value as PaymentStatus, label: o.label }))}
                onChange={(v) => set("paymentStatus", v)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Shipping" error={errors.shipping}>
                <input type="number" step="0.01" min="0" value={values.shipping} onChange={(e) => set("shipping", e.target.value)} className={INPUT} />
              </Field>
              <Field label="Discount" error={errors.discount}>
                <input type="number" step="0.01" min="0" value={values.discount} onChange={(e) => set("discount", e.target.value)} className={INPUT} />
              </Field>
            </div>
            <Field label="Delivery address" error={errors.address} className="sm:col-span-2">
              <textarea value={values.address} onChange={(e) => set("address", e.target.value)} rows={2} className={TEXTAREA} aria-invalid={!!errors.address} />
            </Field>
            <Field label="Internal notes" error={errors.notes} className="sm:col-span-2" hint="Not shown to the customer">
              <textarea value={values.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className={TEXTAREA} />
            </Field>
          </div>
        </form>
      </div>
      <SheetFooter>
        {onDelete && (
          <button type="button" onClick={onDelete} className={`${BUTTON.danger} sm:mr-auto`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        )}
        <button
          type="button"
          onClick={() => printOrderInvoices([order], data, `Invoice ${order.orderNumber}`)}
          className={BUTTON.secondary}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print invoice
        </button>
        <button type="button" onClick={onClose} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" form="order-form" className={BUTTON.primary}>Save order</button>
      </SheetFooter>
    </div>
  );
}

/* ---------- Send to courier sheet (single or bulk) ---------- */

function SendToCourierSheet({
  orders,
  data,
  update,
  onClose
}: {
  orders: DemoOrder[];
  data: DemoDataset;
  update: DemoUpdate;
  onClose: () => void;
}) {
  const [courier, setCourier] = useState<string>(COURIERS[0]);
  const [customTracking, setCustomTracking] = useState("");
  const [note, setNote] = useState("");
  const [markShipped, setMarkShipped] = useState(true);
  const currency = data.settings.currency;
  const isSingle = orders.length === 1;
  const totalCod = orders.reduce((s, o) => s + (o.paymentMethod === "cod" && o.paymentStatus !== "paid" ? o.totalMinor : 0), 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const today = todayIso();
    update((d) => {
      let seed = nextTrackingSeed(d.shipments);
      const newShipments: DemoShipment[] = [];
      const orderIds = new Set(orders.map((o) => o.id));
      const updatedOrders = d.orders.map((o) => {
        if (!orderIds.has(o.id)) return o;
        const nextStatus: OrderStatus = markShipped && (o.status === "pending" || o.status === "confirmed" || o.status === "processing") ? "shipped" : o.status;
        return {
          ...o,
          status: nextStatus,
          events: nextStatus === o.status ? o.events : withStatusEvent(o.events, nextStatus, today, `Sent to ${courier}`)
        };
      });
      const existingByOrder = new Set(d.shipments.map((s) => s.orderId));
      const updatedExisting = d.shipments.map((s) => {
        if (!orderIds.has(s.orderId)) return s;
        return {
          ...s,
          courier,
          trackingCode: isSingle && customTracking.trim() ? customTracking.trim() : s.trackingCode
        };
      });
      for (const o of orders) {
        if (existingByOrder.has(o.id)) continue;
        seed += 1;
        const sh = makeShipmentForOrder(o, courier, seed, today, isSingle ? customTracking : undefined, note || `Sent to ${courier}`);
        sh.weightGrams = o.items.reduce((sum, item) => sum + (d.products.find((p) => p.id === item.productId)?.weightGrams ?? 0) * item.quantity, 0);
        newShipments.push(sh);
      }
      return { ...d, orders: updatedOrders, shipments: [...newShipments, ...updatedExisting] };
    });
    onClose();
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <div className="space-y-5 px-4 py-6 sm:px-6">
        <div className="rounded-xl border border-border/80 bg-background/40 p-4 text-sm">
          <p className="font-semibold">
            {isSingle ? `Order ${orders[0].orderNumber} · ${orders[0].customer}` : `${orders.length} orders selected`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Total COD to collect: <span className="font-medium text-foreground tabular-nums">{formatPrice(totalCod, currency)}</span>
          </p>
        </div>

        <Field control>
          <Select<string>
            label="Select courier"
            value={courier}
            options={COURIERS.map((c) => ({ value: c, label: c }))}
            onChange={setCourier}
          />
        </Field>

        {isSingle && (
          <Field label="Tracking / Consignment ID" hint="Optional — leave blank to auto-generate">
            <input value={customTracking} onChange={(e) => setCustomTracking(e.target.value)} placeholder="e.g. ST-70125" className={INPUT} />
          </Field>
        )}

        <Field label="Pickup note" hint="Optional instruction for the rider">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Call before delivery" className={TEXTAREA} />
        </Field>

        <Toggle
          label="Mark order status as Shipped"
          description="Updates pending, confirmed, or processing orders to shipped automatically."
          checked={markShipped}
          onChange={setMarkShipped}
        />

        {!isSingle && (
          <ul className="max-h-56 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border/80 text-xs">
            {orders.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="font-medium">{o.orderNumber} · {o.customer}</span>
                <span className="text-muted-foreground">{o.city}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <SheetFooter>
        <button type="button" onClick={onClose} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" className={BUTTON.primary}>
          <Truck className="h-4 w-4" aria-hidden="true" />
          Send {orders.length} {orders.length === 1 ? "order" : "orders"} to {courier}
        </button>
      </SheetFooter>
    </form>
  );
}

/* ---------- Create bulk order sheet ---------- */

type BulkRow = {
  id: string;
  customer: string;
  phone: string;
  city: string;
  address: string;
  productId: string;
  quantity: string;
  paymentMethod: PaymentMethod;
  notes: string;
};

function makeEmptyBulkRow(defaultProductId: string): BulkRow {
  return {
    id: newId("brow"),
    customer: "",
    phone: "",
    city: "Dhaka",
    address: "",
    productId: defaultProductId,
    quantity: "1",
    paymentMethod: "cod",
    notes: ""
  };
}

function BulkOrderSheet({ data, update, onClose }: { data: DemoDataset; update: DemoUpdate; onClose: () => void }) {
  const defaultProductId = data.products[0]?.id ?? "";
  const [mode, setMode] = useState<"rows" | "paste">("rows");
  const [rows, setRows] = useState<BulkRow[]>([makeEmptyBulkRow(defaultProductId)]);
  const [pasteText, setPasteText] = useState("");
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [assignCourier, setAssignCourier] = useState<string>("none");
  const [error, setError] = useState<string | null>(null);
  const currency = data.settings.currency;

  function patchRow(id: string, patch: Partial<BulkRow>) {
    setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((cur) => [...cur, makeEmptyBulkRow(defaultProductId)]);
  }

  function duplicateRow(row: BulkRow) {
    setRows((cur) => [...cur, { ...row, id: newId("brow") }]);
  }

  function removeRow(id: string) {
    setRows((cur) => (cur.length > 1 ? cur.filter((r) => r.id !== id) : cur));
  }

  function parseLines() {
    const lines = pasteText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setError("Paste at least one order line.");
      return;
    }
    const parsed: BulkRow[] = lines.map((line) => {
      const parts = line.split(/[,\t|]+/).map((p) => p.trim());
      return {
        id: newId("brow"),
        customer: parts[0] ?? "",
        phone: parts[1] ?? "",
        city: parts[2] || "Dhaka",
        address: parts[3] ?? "",
        productId: defaultProductId,
        quantity: parts[4] && Number(parts[4]) > 0 ? String(Math.trunc(Number(parts[4]))) : "1",
        paymentMethod: "cod",
        notes: parts[5] ?? ""
      };
    });
    setRows(parsed);
    setMode("rows");
    setError(null);
  }

  const estimatedTotal = rows.reduce((sum, r) => {
    const p = data.products.find((pr) => pr.id === r.productId);
    const qty = Math.max(1, Number(r.quantity) || 1);
    return sum + (p ? p.priceMinor * qty : 0) + SHIPPING_FLAT_MINOR;
  }, 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const invalidIdx = rows.findIndex(
      (r) => r.customer.trim().length < 2 || r.phone.trim().length < 7 || r.address.trim().length < 3 || !r.productId
    );
    if (invalidIdx >= 0) {
      setError(`Row ${invalidIdx + 1} needs customer name, phone, address, and a product.`);
      return;
    }
    setError(null);
    const today = todayIso();
    update((d) => {
      let currentOrders = [...d.orders];
      let nextNum = Number(nextOrderNumber(currentOrders).replace(/[^0-9]/g, ""));
      let trackSeed = nextTrackingSeed(d.shipments);
      const createdOrders: DemoOrder[] = [];
      const createdShipments: DemoShipment[] = [];
      const initialStatus: OrderStatus = assignCourier !== "none" ? "shipped" : autoConfirm ? "confirmed" : "pending";

      for (const r of rows) {
        const product = d.products.find((p) => p.id === r.productId);
        if (!product) continue;
        const qty = Math.max(1, Math.trunc(Number(r.quantity) || 1));
        const cat = d.categories.find((c) => c.id === product.categoryId)?.name ?? "General";
        const item: DemoOrderItem = {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          category: cat,
          quantity: qty,
          unitMinor: product.priceMinor
        };
        const totals = calcOrderTotals([item], SHIPPING_FLAT_MINOR, 0, d.products);
        const orderNumber = `#${nextNum++}`;
        const events =
          initialStatus === "pending"
            ? withStatusEvent([], "pending", today, "Created via bulk order")
            : initialStatus === "confirmed"
              ? withStatusEvent(withStatusEvent([], "pending", today, "Created via bulk order"), "confirmed", today, "Auto-confirmed")
              : withStatusEvent(
                  withStatusEvent(withStatusEvent([], "pending", today, "Created via bulk order"), "confirmed", today, "Auto-confirmed"),
                  "shipped",
                  today,
                  `Sent to ${assignCourier}`
                );

        const newOrder: DemoOrder = {
          id: newId("ord"),
          orderNumber,
          customerId: `cust-manual-${nextNum}`,
          customer: r.customer.trim(),
          email: "",
          phone: r.phone.trim(),
          address: r.address.trim(),
          city: r.city.trim() || "Dhaka",
          items: [item],
          subtotalMinor: totals.subtotalMinor,
          discountMinor: 0,
          shippingMinor: SHIPPING_FLAT_MINOR,
          taxMinor: totals.taxMinor,
          totalMinor: totals.totalMinor,
          couponCode: null,
          status: initialStatus,
          events,
          paymentMethod: r.paymentMethod,
          paymentStatus: "unpaid",
          notes: r.notes.trim(),
          currency: d.settings.currency,
          createdAt: today
        };
        createdOrders.push(newOrder);

        if (assignCourier !== "none") {
          trackSeed += 1;
          const sh = makeShipmentForOrder(newOrder, assignCourier, trackSeed, today, undefined, "Created via bulk order");
          sh.weightGrams = (product.weightGrams ?? 0) * qty;
          createdShipments.push(sh);
        }
      }

      currentOrders = [...createdOrders, ...currentOrders];
      return { ...d, orders: currentOrders, shipments: [...createdShipments, ...d.shipments] };
    });
    onClose();
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <div className="space-y-5 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Bulk input mode" className="inline-flex rounded-lg border border-border/80 bg-background/40 p-1">
            <button
              type="button"
              onClick={() => setMode("rows")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${mode === "rows" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Manual rows ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setMode("paste")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${mode === "paste" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Quick paste (CSV)
            </button>
          </div>
          <span className="text-xs text-muted-foreground">
            Est. total: <strong className="text-foreground tabular-nums">{formatPrice(estimatedTotal, currency)}</strong>
          </span>
        </div>

        {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">{error}</p>}

        {mode === "paste" ? (
          <div className="space-y-3">
            <Field
              label="Paste one order per line"
              hint="Format: Name, Phone, City, Address, Qty, Note (comma, tab, or pipe separated)"
            >
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={7}
                placeholder={"Ayesha Rahman, 01711000001, Dhaka, House 12 Road 5 Dhanmondi, 2, Call first\nKarim Hossain, 01812000002, Chattogram, Agrabad C/A, 1"}
                className={TEXTAREA}
              />
            </Field>
            <button type="button" onClick={parseLines} className={BUTTON.secondary}>
              Parse lines into rows
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {rows.map((r, index) => (
              <div key={r.id} className="space-y-3 rounded-xl border border-border/80 bg-background/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Order #{index + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => duplicateRow(r)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRow(r.id)}
                      disabled={rows.length === 1}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                    </button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Customer name">
                    <input value={r.customer} onChange={(e) => patchRow(r.id, { customer: e.target.value })} placeholder="Customer name" className={INPUT} />
                  </Field>
                  <Field label="Phone">
                    <input value={r.phone} onChange={(e) => patchRow(r.id, { phone: e.target.value })} placeholder="01XXXXXXXXX" className={INPUT} />
                  </Field>
                  <Field label="City">
                    <input value={r.city} onChange={(e) => patchRow(r.id, { city: e.target.value })} placeholder="Dhaka" className={INPUT} />
                  </Field>
                  <Field label="Delivery address">
                    <input value={r.address} onChange={(e) => patchRow(r.id, { address: e.target.value })} placeholder="House, road, area" className={INPUT} />
                  </Field>
                  <Field control>
                    <Select<string>
                      label="Product"
                      value={r.productId}
                      options={data.products.map((p) => ({ value: p.id, label: `${p.name} (${formatPrice(p.priceMinor, currency)})` }))}
                      onChange={(v) => patchRow(r.id, { productId: v })}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Qty">
                      <input type="number" min={1} value={r.quantity} onChange={(e) => patchRow(r.id, { quantity: e.target.value })} className={INPUT} />
                    </Field>
                    <Field control>
                      <Select<PaymentMethod>
                        label="Payment"
                        value={r.paymentMethod}
                        options={[
                          { value: "cod", label: "COD" },
                          { value: "sslcommerz", label: "SSLCommerz" },
                          { value: "stripe", label: "Stripe" }
                        ]}
                        onChange={(v) => patchRow(r.id, { paymentMethod: v })}
                      />
                    </Field>
                  </div>
                </div>
              </div>
            ))}
            <button type="button" onClick={addRow} className={BUTTON.secondary}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add another order row
            </button>
          </div>
        )}

        <div className="grid gap-4 rounded-xl border border-border/80 bg-muted/30 p-4 sm:grid-cols-2">
          <Toggle
            label="Auto-confirm orders"
            description="Create orders as Confirmed instead of Pending."
            checked={autoConfirm}
            onChange={setAutoConfirm}
          />
          <Field control>
            <Select<string>
              label="Auto-assign courier"
              value={assignCourier}
              options={[{ value: "none", label: "Do not assign yet" }, ...COURIERS.map((c) => ({ value: c, label: c }))]}
              onChange={setAssignCourier}
            />
          </Field>
        </div>
      </div>
      <SheetFooter>
        <button type="button" onClick={onClose} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" disabled={mode === "paste"} className={BUTTON.primary}>
          Create {rows.length} {rows.length === 1 ? "order" : "orders"}
        </button>
      </SheetFooter>
    </form>
  );
}

function csvFor(orders: DemoOrder[], data: DemoDataset): string {
  const money = (minor: number) => fromMinor(minor);
  const shipmentFor = (id: string) => data.shipments.find((s) => s.orderId === id);
  const rows = orders.map((o) => {
    const shipment = shipmentFor(o.id);
    return [
      o.orderNumber,
      o.createdAt,
      o.customer,
      o.email,
      o.phone,
      o.city,
      o.address,
      o.items.map((i) => `${i.quantity}x ${i.name}`).join("; "),
      money(o.subtotalMinor),
      money(o.discountMinor),
      money(o.shippingMinor),
      money(o.taxMinor),
      money(o.totalMinor),
      o.couponCode ?? "",
      PAYMENT_METHOD_LABEL[o.paymentMethod],
      o.paymentStatus,
      o.status,
      shipment?.courier ?? "",
      shipment?.trackingCode ?? ""
    ];
  });
  return toCsv(
    ["Order", "Date", "Customer", "Email", "Phone", "City", "Address", "Items", "Subtotal", "Discount", "Shipping", "Tax", "Total", "Coupon", "Payment method", "Payment status", "Status", "Courier", "Tracking"],
    rows
  );
}

export function OrdersPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  // The date is read after mount, so server and browser render the same first frame.
  const [today, setToday] = useState("");
  useEffect(() => setToday(todayIso()), []);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [scope, setScope] = useState<"today" | "all" | "custom">("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("view");
  const [pending, setPending] = useState<DemoOrder[] | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [courierOrders, setCourierOrders] = useState<DemoOrder[] | null>(null);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>("confirmed");
  const [printOpen, setPrintOpen] = useState(false);
  const [printMode, setPrintMode] = useState<"selected" | "all_shown" | OrderStatus>("confirmed");
  const [quickCourierOpen, setQuickCourierOpen] = useState(false);

  const range = scope === "all" ? { from: "", to: "" } : scope === "today" ? { from: today, to: today } : { from, to };
  const dateFiltered = useMemo(() => {
    if (scope === "today" && !today) return [];
    return data.orders
      .filter((o) => (!range.from || o.createdAt >= range.from) && (!range.to || o.createdAt <= range.to))
      .filter(
        (o) =>
          o.orderNumber.includes(query) ||
          o.customer.toLowerCase().includes(query.toLowerCase()) ||
          o.phone.toLowerCase().includes(query.toLowerCase())
      );
    // range is derived from scope/today/from/to, which are the real dependencies here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.orders, scope, today, from, to, query]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: dateFiltered.length };
    for (const o of ORDER_STATUS_OPTIONS) counts[o.value] = 0;
    for (const o of dateFiltered) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return counts;
  }, [dateFiltered]);

  const visible = useMemo(() => {
    return dateFiltered
      .filter((o) => status === "all" || o.status === status)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  }, [dateFiltered, status]);

  const visibleIds = visible.map((o) => o.id);
  const selectedVisible = selected.filter((id) => visibleIds.includes(id));
  const allChecked = visible.length > 0 && selectedVisible.length === visible.length;
  const someChecked = selectedVisible.length > 0 && !allChecked;
  const toggleAll = () => setSelected(allChecked ? [] : visibleIds);
  const toggleOne = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const drawerOrder = data.orders.find((o) => o.id === drawerId);
  const revenue = visible.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.totalMinor, 0);

  const scopeLabel =
    scope === "today" ? (today ? `Today · ${formatDisplayDate(today)}` : "Today") : scope === "all" ? "All dates" : from && to ? `${formatDisplayDate(from)} – ${formatDisplayDate(to)}` : "Pick a date range";

  function applyStatus(orders: DemoOrder[], next: OrderStatus) {
    const ids = new Set(orders.map((o) => o.id));
    const date = todayIso();
    update((d) => ({
      ...d,
      orders: d.orders.map((o) =>
        !ids.has(o.id)
          ? o
          : {
              ...o,
              status: next,
              events: next === o.status ? o.events : withStatusEvent(o.events, next, date, `Status set to ${next}`)
            }
      ),
      shipments:
        next === "delivered"
          ? d.shipments.map((s) => (ids.has(s.orderId) && s.status !== "delivered" ? { ...s, status: "delivered" as ShipmentStatus } : s))
          : d.shipments
    }));
  }

  function deleteOrders(orders: DemoOrder[]) {
    const ids = orders.map((o) => o.id);
    update((d) => ({
      ...d,
      orders: d.orders.filter((o) => !ids.includes(o.id)),
      shipments: d.shipments.filter((s) => !ids.includes(s.orderId))
    }));
    setSelected((cur) => cur.filter((id) => !ids.includes(id)));
    setPending(null);
  }

  function exportCsv() {
    const rows = selectedVisible.length > 0 ? visible.filter((o) => selectedVisible.includes(o.id)) : visible;
    const name = scope === "today" ? `orders-${today || "today"}.csv` : scope === "all" ? "orders-all.csv" : `orders-${from || "start"}-to-${to || "end"}.csv`;
    downloadCsv(name, csvFor(rows, data));
  }

  const deletable = (orders: DemoOrder[]) => orders.filter((o) => !SHIPPED_STATES.includes(o.status));
  const selectedOrders = visible.filter((o) => selectedVisible.includes(o.id));
  const shipmentFor = (id: string) => data.shipments.find((s) => s.orderId === id);

  const pendingDeletable = pending ? deletable(pending) : [];
  const pendingSkipped = pending ? pending.length - pendingDeletable.length : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Orders" value={String(visible.length)} hint={scopeLabel} icon={ShoppingCart} />
        <StatCard label="Net value" value={formatPrice(revenue, data.settings.currency)} hint="Excludes cancelled" />
        <StatCard label="Needs action" value={String(visible.filter((o) => o.status === "pending" || o.status === "confirmed").length)} hint="Pending or confirmed" />
        <StatCard label="Unpaid" value={String(visible.filter((o) => o.paymentStatus === "unpaid" && o.status !== "cancelled").length)} hint="Not cancelled" />
      </div>

      <Panel
        title="Orders"
        description="Confirm orders, assign couriers, edit order details manually, or create orders in bulk."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setBulkOpen(true)} className={BUTTON.primary}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create bulk order
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedOrders.length > 0) {
                  setCourierOrders(selectedOrders);
                } else {
                  setQuickCourierOpen(true);
                }
              }}
              disabled={data.orders.length === 0}
              className={BUTTON.secondary}
            >
              <Truck className="h-4 w-4" aria-hidden="true" />
              Send to courier{selectedVisible.length ? ` (${selectedVisible.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => {
                setPrintMode(selectedVisible.length > 0 ? "selected" : "all_shown");
                setPrintOpen(true);
              }}
              disabled={data.orders.length === 0}
              className={BUTTON.secondary}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print invoices{selectedVisible.length ? ` (${selectedVisible.length})` : ""}
            </button>
            <button type="button" onClick={exportCsv} disabled={visible.length === 0} className={BUTTON.secondary}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV{selectedVisible.length ? ` (${selectedVisible.length})` : ""}
            </button>
            <button type="button" onClick={() => setPending(visible)} disabled={visible.length === 0} className={BUTTON.danger}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete all shown
            </button>
          </div>
        }
      >
        {/* Date scope */}
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Date range" className="inline-flex h-10 w-full items-center rounded-lg border border-border/80 bg-background/40 p-1 sm:w-auto">
            {(
              [
                ["today", "Today"],
                ["all", "All dates"],
                ["custom", "Date range"]
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={scope === value}
                onClick={() => setScope(value)}
                className={`h-full flex-1 rounded-md px-3 text-sm font-medium transition-colors sm:flex-none ${
                  scope === value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {scope === "custom" && (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:w-48 sm:flex-none">
                <span className="shrink-0 text-xs font-medium text-muted-foreground">From</span>
                <div className="min-w-0 flex-1">
                  <DatePicker label="From date" value={from} onChange={setFrom} placeholder="Start date" />
                </div>
              </div>
              <span className="hidden text-xs text-muted-foreground sm:inline" aria-hidden="true">–</span>
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:w-48 sm:flex-none">
                <span className="shrink-0 text-xs font-medium text-muted-foreground">To</span>
                <div className="min-w-0 flex-1">
                  <DatePicker label="To date" value={to} onChange={setTo} placeholder="End date" />
                </div>
              </div>
              {(from || to) && (
                <button
                  type="button"
                  onClick={() => {
                    setFrom("");
                    setTo("");
                  }}
                  className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {/* Status tabs */}
        <div role="tablist" aria-label="Order status" className="flex w-full gap-1.5 overflow-x-auto pb-1">
          {[{ value: "all", label: "All" }, ...ORDER_STATUS_OPTIONS].map((tab) => {
            const active = status === tab.value;
            const count = statusCounts[tab.value] ?? 0;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(tab.value)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border/80 bg-background/40 text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                    active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <Toolbar search={query} onSearch={setQuery} placeholder="Search order, customer, or phone" />

        {/* Bulk bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/40 px-4 py-2.5 text-sm">
          <label className="flex cursor-pointer items-center gap-3">
            <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={toggleAll} aria-label="Select all shown orders" />
            <span className="text-muted-foreground">
              {selectedVisible.length > 0 ? `${selectedVisible.length} selected` : `${visible.length} ${visible.length === 1 ? "order" : "orders"} shown`}
            </span>
          </label>
          {selectedVisible.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyStatus(selectedOrders, "confirmed")}
                className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Confirm selected
              </button>
              <button
                type="button"
                onClick={() => setCourierOrders(selectedOrders)}
                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
              >
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                Send to courier ({selectedOrders.length})
              </button>
              <button
                type="button"
                onClick={() => printOrderInvoices(selectedOrders, data, `Invoices (${selectedOrders.length} selected)`)}
                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print invoices ({selectedOrders.length})
              </button>
              <div className="flex items-center gap-1.5">
                <div className="w-32">
                  <Select<OrderStatus>
                    label="Bulk status"
                    value={bulkStatus}
                    options={ORDER_STATUS_OPTIONS.map((o) => ({ value: o.value as OrderStatus, label: o.label }))}
                    onChange={setBulkStatus}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => applyStatus(selectedOrders, bulkStatus)}
                  className="rounded-lg border border-border/80 bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  Apply
                </button>
              </div>
              <button type="button" onClick={() => setSelected([])} className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                Clear
              </button>
              <button type="button" onClick={() => setPending(selectedOrders)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">
                Delete selected
              </button>
            </div>
          )}
        </div>

        {data.orders.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No orders yet"
            body="Orders appear here once customers check out, or create orders manually in bulk."
            action={
              <button type="button" onClick={() => setBulkOpen(true)} className={BUTTON.primary}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create bulk order
              </button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title={scope === "today" ? "No orders today" : "No orders match"}
            body={scope === "today" ? "Orders placed today appear here. Look at another date or see every order." : "Try another date range or status."}
            action={
              <button type="button" onClick={() => setScope("all")} className={BUTTON.secondary}>
                Show all orders
              </button>
            }
          />
        ) : (
          <Table head={["Order", "Customer", "Items", "Total", "Payment", "Courier", "Status", ""]}>
            {visible.map((o) => {
              const sh = shipmentFor(o.id);
              return (
                <Tr key={o.id}>
                  <Td className="lg:whitespace-nowrap">
                    <label className="flex cursor-pointer items-center gap-3">
                      <Checkbox checked={selected.includes(o.id)} onCheckedChange={() => toggleOne(o.id)} aria-label={`Select order ${o.orderNumber}`} />
                      <span className="min-w-0">
                        <span className="block font-semibold">{o.orderNumber}</span>
                        <span className="block whitespace-nowrap text-xs text-muted-foreground">{formatDisplayDate(o.createdAt)}</span>
                      </span>
                    </label>
                  </Td>
                  <Td label="Customer" className="lg:whitespace-nowrap">
                    <span className="flex min-w-0 flex-col items-end text-right lg:items-start lg:text-left">
                      <span className="block max-w-[180px] truncate font-medium">{o.customer}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{o.phone}</span>
                    </span>
                  </Td>
                  <Td label="Items" className="tabular-nums lg:whitespace-nowrap">{o.items.reduce((s, i) => s + i.quantity, 0)}</Td>
                  <Td label="Total" className="tabular-nums font-medium lg:whitespace-nowrap">{formatPrice(o.totalMinor, o.currency)}</Td>
                  <Td label="Payment" className="lg:whitespace-nowrap">
                    <span className="flex flex-col items-end gap-1 lg:items-start">
                      <Pill tone={PAYMENT_TONE[o.paymentStatus]}>{o.paymentStatus}</Pill>
                      <span className="text-[11px] text-muted-foreground">{PAYMENT_METHOD_LABEL[o.paymentMethod]}</span>
                    </span>
                  </Td>
                  <Td label="Courier" className="lg:whitespace-nowrap">
                    {sh ? (
                      <button
                        type="button"
                        onClick={() => setCourierOrders([o])}
                        className="group inline-flex min-w-[128px] items-center gap-2 rounded-lg border border-border/80 bg-background/70 px-2.5 py-1.5 text-left transition-colors hover:border-primary/40 hover:bg-accent"
                        title={`Update courier (${sh.status})`}
                      >
                        <Truck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold leading-tight text-foreground">{sh.courier}</span>
                          <span className="block font-mono text-[10px] leading-tight text-muted-foreground">{sh.trackingCode}</span>
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCourierOrders([o])}
                        className="inline-flex h-8 min-w-[128px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-dashed border-border bg-background/40 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-accent hover:text-foreground"
                      >
                        <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Add courier
                      </button>
                    )}
                  </Td>
                  <Td label="Status" className="lg:whitespace-nowrap">
                    <div className="flex items-center justify-end lg:justify-start">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Change status for order ${o.orderNumber}`}
                            className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${ORDER_STATUS_BADGE_CLASS[o.status]}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${ORDER_STATUS_DOT_CLASS[o.status]}`} aria-hidden="true" />
                            <span>{o.status}</span>
                            <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-40">
                          {ORDER_STATUS_OPTIONS.map((opt) => {
                            const value = opt.value as OrderStatus;
                            const isCurrent = o.status === value;
                            return (
                              <DropdownMenuItem
                                key={value}
                                onSelect={() => applyStatus([o], value)}
                                className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium"
                              >
                                <span className="flex items-center gap-2">
                                  <span className={`h-2 w-2 rounded-full ${ORDER_STATUS_DOT_CLASS[value]}`} aria-hidden="true" />
                                  {opt.label}
                                </span>
                                {isCurrent && <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </Td>
                  <Td className="border-t border-border/50 pt-2.5 lg:border-0 lg:pt-3 lg:whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => printOrderInvoices([o], data, `Invoice ${o.orderNumber}`)}
                        title={`Print invoice ${o.orderNumber}`}
                        aria-label={`Print invoice for order ${o.orderNumber}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Printer className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerMode("view");
                          setDrawerId(o.id);
                        }}
                        title={`View order ${o.orderNumber}`}
                        aria-label={`View order ${o.orderNumber}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerMode("edit");
                          setDrawerId(o.id);
                        }}
                        title={`Edit order ${o.orderNumber}`}
                        aria-label={`Edit order ${o.orderNumber}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending([o])}
                        title={`Delete order ${o.orderNumber}`}
                        aria-label={`Delete order ${o.orderNumber}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <Sheet open={!!drawerOrder} title={drawerOrder ? `Order ${drawerOrder.orderNumber}` : "Order"} description={drawerOrder ? `${drawerOrder.customer} · placed ${formatDisplayDate(drawerOrder.createdAt)}` : undefined} onClose={() => setDrawerId(null)} width="max-w-2xl">
        {drawerOrder && drawerMode === "view" ? (
          <OrderDetailsView
            key={`view-${drawerOrder.id}`}
            order={drawerOrder}
            data={data}
            onEdit={() => setDrawerMode("edit")}
            onClose={() => setDrawerId(null)}
            onDelete={() => {
              const target = drawerOrder;
              setDrawerId(null);
              setPending([target]);
            }}
          />
        ) : (
          drawerOrder && (
            <OrderDrawer
              key={`edit-${drawerOrder.id}`}
              order={drawerOrder}
              data={data}
              update={update}
              onClose={() => setDrawerId(null)}
              onDelete={() => {
                const target = drawerOrder;
                setDrawerId(null);
                setPending([target]);
              }}
            />
          )
        )}
      </Sheet>

      <Sheet
        open={bulkOpen}
        title="Create bulk order"
        description="Add multiple orders manually or paste CSV lines, optionally auto-confirm and assign to a courier."
        onClose={() => setBulkOpen(false)}
        width="max-w-3xl"
      >
        {bulkOpen && <BulkOrderSheet data={data} update={update} onClose={() => setBulkOpen(false)} />}
      </Sheet>

      <Sheet
        open={quickCourierOpen}
        title="Bulk send to courier"
        description="Choose a group of orders to dispatch together — no need to tick each checkbox one by one."
        onClose={() => setQuickCourierOpen(false)}
        width="max-w-lg"
      >
        {quickCourierOpen && (() => {
          const assignedIds = new Set(data.shipments.map((s) => s.orderId));
          const unassignedConfirmed = data.orders.filter((o) => o.status === "confirmed" && !assignedIds.has(o.id));
          const unassignedProcessing = data.orders.filter((o) => o.status === "processing" && !assignedIds.has(o.id));
          const unassignedShown = visible.filter((o) => o.status !== "cancelled" && !assignedIds.has(o.id));
          const unassignedAll = data.orders.filter((o) => (o.status === "confirmed" || o.status === "processing") && !assignedIds.has(o.id));
          const groups = [
            { label: "All unassigned Confirmed orders", hint: "Most common — ready to ship", orders: unassignedConfirmed },
            { label: "All unassigned Processing orders", hint: "Being packed now", orders: unassignedProcessing },
            { label: "Confirmed + Processing (all unassigned)", hint: "Everything ready for pickup", orders: unassignedAll },
            { label: "All unassigned orders shown here", hint: "Follows your current tabs & date filter", orders: unassignedShown }
          ];
          return (
            <div className="flex min-h-full flex-col">
              <div className="space-y-3 px-4 py-6 sm:px-6">
                {groups.map((g) => (
                  <button
                    key={g.label}
                    type="button"
                    disabled={g.orders.length === 0}
                    onClick={() => {
                      setQuickCourierOpen(false);
                      setCourierOrders(g.orders);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/40 px-4 py-3.5 text-left transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{g.label}</p>
                      <p className="text-xs text-muted-foreground">{g.hint}</p>
                    </div>
                    <Pill tone={g.orders.length > 0 ? "info" : "neutral"}>
                      {g.orders.length} {g.orders.length === 1 ? "order" : "orders"}
                    </Pill>
                  </button>
                ))}
              </div>
              <SheetFooter>
                <button type="button" onClick={() => setQuickCourierOpen(false)} className={BUTTON.secondary}>Close</button>
              </SheetFooter>
            </div>
          );
        })()}
      </Sheet>

      <Sheet
        open={courierOrders !== null}
        title={courierOrders && courierOrders.length > 1 ? `Send ${courierOrders.length} orders to courier` : `Assign courier${courierOrders?.[0] ? ` · ${courierOrders[0].orderNumber}` : ""}`}
        description="Pick a courier partner to dispatch these orders and generate tracking IDs."
        onClose={() => setCourierOrders(null)}
        width="max-w-xl"
      >
        {courierOrders && (
          <SendToCourierSheet
            orders={courierOrders}
            data={data}
            update={update}
            onClose={() => {
              setCourierOrders(null);
              if (courierOrders.length > 1) setSelected([]);
            }}
          />
        )}
      </Sheet>

      <Sheet
        open={printOpen}
        title="Print invoices"
        description="Print selected orders, all shown orders, or every order with a specific status (one invoice per page)."
        onClose={() => setPrintOpen(false)}
        width="max-w-lg"
      >
        {printOpen && (() => {
          const ordersForMode =
            printMode === "selected"
              ? selectedOrders
              : printMode === "all_shown"
                ? visible
                : data.orders.filter((o) => o.status === printMode);
          const countFor = (m: "selected" | "all_shown" | OrderStatus) =>
            m === "selected"
              ? selectedOrders.length
              : m === "all_shown"
                ? visible.length
                : data.orders.filter((o) => o.status === m).length;
          const options: { value: "selected" | "all_shown" | OrderStatus; label: string; hint: string }[] = [
            { value: "selected", label: "Selected orders (checkbox)", hint: `${countFor("selected")} orders` },
            { value: "all_shown", label: "All currently shown orders", hint: `${countFor("all_shown")} orders` },
            ...ORDER_STATUS_OPTIONS.map((o) => ({
              value: o.value as OrderStatus,
              label: `Status: ${o.label}`,
              hint: `${countFor(o.value as OrderStatus)} orders`
            }))
          ];
          return (
            <div className="flex min-h-full flex-col">
              <div className="space-y-3 px-4 py-6 sm:px-6">
                {options.map((opt) => {
                  const count = countFor(opt.value);
                  const active = printMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPrintMode(opt.value)}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                        active ? "border-primary bg-primary/10 text-foreground" : "border-border/80 bg-background/40 hover:bg-accent"
                      }`}
                    >
                      <span className="font-medium">{opt.label}</span>
                      <Pill tone={count > 0 ? (active ? "info" : "neutral") : "neutral"}>{opt.hint}</Pill>
                    </button>
                  );
                })}
              </div>
              <SheetFooter>
                <button type="button" onClick={() => setPrintOpen(false)} className={BUTTON.secondary}>Cancel</button>
                <button
                  type="button"
                  disabled={ordersForMode.length === 0}
                  onClick={() => {
                    const label =
                      printMode === "selected"
                        ? `Invoices (${ordersForMode.length} selected)`
                        : printMode === "all_shown"
                          ? `Invoices (${ordersForMode.length} shown)`
                          : `Invoices - ${printMode} (${ordersForMode.length})`;
                    printOrderInvoices(ordersForMode, data, label);
                    setPrintOpen(false);
                  }}
                  className={BUTTON.primary}
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print {ordersForMode.length} {ordersForMode.length === 1 ? "invoice" : "invoices"}
                </button>
              </SheetFooter>
            </div>
          );
        })()}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={pending && pending.length > 1 ? `Delete ${pending.length} orders?` : `Delete order ${pending?.[0]?.orderNumber ?? ""}?`}
        body={
          pendingSkipped > 0
            ? `${pendingDeletable.length} orders will be removed. ${pendingSkipped} shipped or delivered ${pendingSkipped === 1 ? "order is" : "orders are"} kept, since they are part of the sales record.`
            : "The orders and their shipments are removed from the dashboard. This cannot be undone."
        }
        confirmLabel={`Delete ${pendingDeletable.length} ${pendingDeletable.length === 1 ? "order" : "orders"}`}
        blockedReason={pending && pendingDeletable.length === 0 ? "Shipped and delivered orders cannot be deleted. Cancel an order to keep its record." : undefined}
        onConfirm={() => pending && deleteOrders(pendingDeletable)}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

/* ============================ Couriers ============================ */

type ShipmentFormValues = { orderId: string; courier: string; phone: string; address: string; city: string };

const shipmentFormSchema = z.object({
  orderId: z.string().min(1, "Choose an order."),
  courier: z.string().min(1, "Choose a courier."),
  phone: z.string().trim().regex(/^\+?[0-9][0-9 -]{7,15}$/, "Enter a valid phone number."),
  address: z.string().trim().min(5, "Enter the delivery address."),
  city: z.string().trim().min(2, "Enter a city.")
});

function NewShipmentForm({ data, update, onClose }: { data: DemoDataset; update: DemoUpdate; onClose: () => void }) {
  const ready = data.orders.filter((o) => o.status === "confirmed" || o.status === "processing");
  const first = ready[0];
  const form = useEntityForm<ShipmentFormValues>(
    {
      orderId: first?.id ?? "",
      courier: COURIERS[0],
      phone: first?.phone ?? "",
      address: first?.address ?? "",
      city: first?.city ?? ""
    },
    shipmentFormSchema
  );
  const { values, errors, set, patch, fail } = form;
  const order = ready.find((o) => o.id === values.orderId);
  const weightGrams = order ? order.items.reduce((sum, item) => sum + (data.products.find((p) => p.id === item.productId)?.weightGrams ?? 0) * item.quantity, 0) : 0;
  const codAmountMinor = order && order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? order.totalMinor : 0;

  const submit = form.submit((v) => {
    const chosen = ready.find((o) => o.id === v.orderId);
    if (!chosen) return fail("orderId", "Choose an order that is ready to ship.");
    const today = todayIso();
    const number = data.shipments.reduce((max, s) => Math.max(max, Number(s.trackingCode.split("-")[1]) || 0), 70100) + 1;
    const trackingCode = `${v.courier.slice(0, 2).toUpperCase()}-${number}`;
    const weight = chosen.items.reduce((sum, item) => sum + (data.products.find((p) => p.id === item.productId)?.weightGrams ?? 0) * item.quantity, 0);
    const cod = chosen.paymentMethod === "cod" && chosen.paymentStatus !== "paid" ? chosen.totalMinor : 0;
    const shipment: DemoShipment = {
      id: newId("ship"),
      orderId: chosen.id,
      orderNumber: chosen.orderNumber,
      courier: v.courier,
      trackingCode,
      recipient: chosen.customer,
      phone: v.phone.trim(),
      destination: `${v.address.trim()}, ${v.city.trim()}`,
      itemsSummary: chosen.items.map((item) => `${item.quantity}× ${item.name}`).join(", "),
      weightGrams: weight,
      codAmountMinor: cod,
      status: "picked_up",
      events: [{ status: "picked_up", at: today, note: `Picked up by ${v.courier} · ${trackingCode}` }],
      createdAt: today
    };
    update((d) => ({
      ...d,
      shipments: [shipment, ...d.shipments],
      orders: d.orders.map((o) =>
        o.id === chosen.id ? { ...o, status: "shipped" as OrderStatus, events: withStatusEvent(o.events, "shipped", today, `Handed to ${v.courier} · ${trackingCode}`) } : o
      )
    }));
    onClose();
  });

  if (ready.length === 0) {
    return (
      <div className="px-6 py-10 text-sm text-muted-foreground">
        No confirmed or processing orders are waiting for dispatch. Confirm an order first, then create its shipment.
      </div>
    );
  }

  return (
    <form id="shipment-form" onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="space-y-8 px-4 py-6 sm:px-6">
        <section className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          <Field control error={errors.orderId} className="sm:col-span-2">
            <Select<string>
              label="Order"
              value={values.orderId}
              onChange={(id) => {
                const next = ready.find((o) => o.id === id);
                patch({ orderId: id, phone: next?.phone ?? "", address: next?.address ?? "", city: next?.city ?? "" });
              }}
              options={ready.map((o) => ({ value: o.id, label: `${o.orderNumber} · ${o.customer}`, description: o.city }))}
            />
          </Field>
          <Field control error={errors.courier}>
            <Select<string> label="Courier" value={values.courier} onChange={(v) => set("courier", v)} options={COURIERS.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Recipient phone" error={errors.phone}>
            <input value={values.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" className={INPUT} aria-invalid={!!errors.phone} />
          </Field>
          <Field label="Delivery address" error={errors.address} className="sm:col-span-2">
            <textarea value={values.address} onChange={(e) => set("address", e.target.value)} rows={2} className={TEXTAREA} aria-invalid={!!errors.address} />
          </Field>
          <Field label="City" error={errors.city}>
            <input value={values.city} onChange={(e) => set("city", e.target.value)} className={INPUT} aria-invalid={!!errors.city} />
          </Field>
        </section>

        {order && (
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Parcel contents</h3>
            <ul className="divide-y divide-border/70 rounded-xl border border-border/80">
              {order.items.map((item) => (
                <li key={item.productId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate">{item.quantity}× {item.name}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{item.sku}</span>
                </li>
              ))}
            </ul>
            <dl className="grid grid-cols-3 gap-3 rounded-xl bg-muted/40 p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Weight</dt><dd className="font-medium tabular-nums">{(weightGrams / 1000).toFixed(2)} kg</dd></div>
              <div><dt className="text-xs text-muted-foreground">Cash on delivery</dt><dd className="font-medium tabular-nums">{codAmountMinor ? formatPrice(codAmountMinor, order.currency) : "Prepaid"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Payment</dt><dd className="font-medium">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</dd></div>
            </dl>
          </section>
        )}
      </div>
      <SheetFooter>
        <button type="button" onClick={onClose} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" form="shipment-form" className={BUTTON.primary}>Create shipment</button>
      </SheetFooter>
    </form>
  );
}

function ShipmentDrawer({ shipment, data, update, onClose }: { shipment: DemoShipment; data: DemoDataset; update: DemoUpdate; onClose: () => void }) {
  const next = SHIPMENT_NEXT[shipment.status];
  const active = shipment.status !== "delivered" && shipment.status !== "returned";

  function move(status: ShipmentStatus) {
    const today = todayIso();
    const note = SHIPMENT_NOTE[status];
    update((d) => ({
      ...d,
      shipments: d.shipments.map((s) => (s.id === shipment.id ? { ...s, status, events: [...s.events.filter((e) => e.status !== status), { status, at: today, note }] } : s)),
      orders:
        status === "delivered"
          ? d.orders.map((o) =>
              o.id === shipment.orderId
                ? {
                    ...o,
                    status: "delivered" as OrderStatus,
                    paymentStatus: (shipment.codAmountMinor > 0 ? "paid" : o.paymentStatus) as PaymentStatus,
                    events: withStatusEvent(o.events, "delivered", today, "Delivered by courier")
                  }
                : o
            )
          : d.orders
    }));
  }

  return (
    <div className="space-y-8 px-4 py-6 sm:px-6">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Delivery timeline</h3>
        <div className="rounded-xl border border-border/80 bg-background/40 p-4">
          <OrderTimeline steps={shipmentSteps(shipment.status, shipment.events)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {next && (
            <button type="button" onClick={() => move(next)} className={BUTTON.primary}>
              Mark {SHIPMENT_LABEL[next].toLowerCase()}
            </button>
          )}
          {active && (
            <button type="button" onClick={() => move("returned")} className={BUTTON.danger}>
              Mark returned
            </button>
          )}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border border-border/80 p-4 text-sm">
        <div><p className="text-xs text-muted-foreground">Courier</p><p className="font-medium">{shipment.courier}</p></div>
        <div><p className="text-xs text-muted-foreground">Tracking code</p><p className="font-mono font-medium">{shipment.trackingCode}</p></div>
        <div><p className="text-xs text-muted-foreground">Recipient</p><p className="font-medium">{shipment.recipient}</p></div>
        <div><p className="text-xs text-muted-foreground">Phone</p><p className="font-medium tabular-nums">{shipment.phone}</p></div>
        <div className="col-span-2"><p className="text-xs text-muted-foreground">Destination</p><p className="font-medium">{shipment.destination}</p></div>
        <div className="col-span-2"><p className="text-xs text-muted-foreground">Contents</p><p className="font-medium">{shipment.itemsSummary}</p></div>
        <div><p className="text-xs text-muted-foreground">Weight</p><p className="font-medium tabular-nums">{(shipment.weightGrams / 1000).toFixed(2)} kg</p></div>
        <div><p className="text-xs text-muted-foreground">Cash to collect</p><p className="font-medium tabular-nums">{shipment.codAmountMinor ? formatPrice(shipment.codAmountMinor, data.settings.currency) : "Prepaid"}</p></div>
      </section>
      <button type="button" onClick={onClose} className={`${BUTTON.secondary} w-full sm:w-auto`}>Close</button>
    </div>
  );
}

const SHIPMENT_STATUS_OPTIONS: { value: ShipmentStatus; label: string; dot: string; badge: string }[] = [
  { value: "picked_up", label: "Picked up", dot: "bg-primary", badge: "border-primary/30 bg-primary/12 text-primary hover:bg-primary/20" },
  { value: "in_transit", label: "In transit", dot: "bg-sky-500", badge: "border-sky-500/30 bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 dark:text-sky-400" },
  { value: "out_for_delivery", label: "Out for delivery", dot: "bg-amber-500", badge: "border-amber-500/30 bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400" },
  { value: "delivered", label: "Delivered", dot: "bg-emerald-500", badge: "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400" },
  { value: "returned", label: "Returned", dot: "bg-destructive", badge: "border-destructive/30 bg-destructive/12 text-destructive hover:bg-destructive/20" }
];

function shipmentCsv(shipments: DemoShipment[], currency: string): string {
  return toCsv(
    ["Order", "Tracking ID", "Courier", "Recipient", "Phone", "Destination", "Items", "COD Amount", "Status", "Created"],
    shipments.map((s) => [
      s.orderNumber,
      s.trackingCode,
      s.courier,
      s.recipient,
      s.phone,
      s.destination,
      s.itemsSummary,
      s.codAmountMinor ? fromMinor(s.codAmountMinor) : "0.00",
      SHIPMENT_LABEL[s.status],
      s.createdAt
    ])
  ).replace(/$/g, () => (currency ? "" : ""));
}

export function CouriersPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [creating, setCreating] = useState(false);
  const [shipmentId, setShipmentId] = useState<string | null>(null);
  const [pending, setPending] = useState<DemoShipment[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | ShipmentStatus>("all");
  const [courierFilter, setCourierFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const ready = data.orders.filter((o) => o.status === "confirmed" || o.status === "processing").length;
  const shipment = data.shipments.find((s) => s.id === shipmentId);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.shipments
      .filter((s) => courierFilter === "all" || s.courier === courierFilter)
      .filter(
        (s) =>
          !q ||
          s.orderNumber.toLowerCase().includes(q) ||
          s.trackingCode.toLowerCase().includes(q) ||
          s.recipient.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.destination.toLowerCase().includes(q)
      );
  }, [data.shipments, courierFilter, query]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseFiltered.length };
    for (const opt of SHIPMENT_STATUS_OPTIONS) counts[opt.value] = 0;
    for (const s of baseFiltered) counts[s.status] = (counts[s.status] ?? 0) + 1;
    return counts;
  }, [baseFiltered]);

  const visible = useMemo(() => {
    return baseFiltered.filter((s) => statusFilter === "all" || s.status === statusFilter);
  }, [baseFiltered, statusFilter]);

  const visibleIds = visible.map((s) => s.id);
  const selectedVisible = selected.filter((id) => visibleIds.includes(id));
  const selectedShipments = visible.filter((s) => selectedVisible.includes(s.id));
  const allChecked = visible.length > 0 && selectedVisible.length === visible.length;
  const someChecked = selectedVisible.length > 0 && !allChecked;
  const toggleAll = () => setSelected(allChecked ? [] : visibleIds);
  const toggleOne = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  function applyShipmentStatus(targets: DemoShipment[], next: ShipmentStatus) {
    const ids = new Set(targets.map((s) => s.id));
    const orderIds = new Set(targets.map((s) => s.orderId));
    const date = todayIso();
    update((d) => ({
      ...d,
      shipments: d.shipments.map((s) =>
        !ids.has(s.id) || s.status === next
          ? s
          : {
              ...s,
              status: next,
              events: [...s.events, { status: next, at: date, note: SHIPMENT_NOTE[next] }]
            }
      ),
      orders:
        next === "delivered"
          ? d.orders.map((o) =>
              !orderIds.has(o.id) || o.status === "delivered"
                ? o
                : { ...o, status: "delivered", events: withStatusEvent(o.events, "delivered", date, "Delivered by courier") }
            )
          : d.orders
    }));
  }

  function copyTracking(s: DemoShipment) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(s.trackingCode).catch(() => undefined);
    }
    setCopiedId(s.id);
    setTimeout(() => setCopiedId((cur) => (cur === s.id ? null : cur)), 1500);
  }

  function exportShipments() {
    const rows = selectedShipments.length > 0 ? selectedShipments : visible;
    downloadCsv(`shipments-${todayIso() || "all"}.csv`, shipmentCsv(rows, data.settings.currency));
  }

  const deliveredCount = data.shipments.filter((s) => s.status === "delivered").length;
  const returnedCount = data.shipments.filter((s) => s.status === "returned").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Ready to ship" value={String(ready)} hint="Confirmed or processing" icon={PackageCheck} />
        <StatCard label="On the road" value={String(data.shipments.filter((s) => s.status !== "delivered" && s.status !== "returned").length)} hint="Picked up or delivering" icon={Truck} />
        <StatCard label="Delivered" value={String(deliveredCount)} hint={`${returnedCount} returned`} />
        <StatCard
          label="Cash to collect"
          value={formatPrice(data.shipments.filter((s) => s.status !== "delivered" && s.status !== "returned").reduce((sum, s) => sum + s.codAmountMinor, 0), data.settings.currency)}
          hint="Pending COD parcels"
        />
      </div>

      <Panel
        title="Shipments"
        description="Track parcels, update delivery stages, filter by courier partner, and export daily manifests."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportShipments} disabled={visible.length === 0} className={BUTTON.secondary}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV{selectedVisible.length ? ` (${selectedVisible.length})` : ""}
            </button>
            <button type="button" onClick={() => setCreating(true)} className={BUTTON.primary}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New shipment
            </button>
          </div>
        }
      >
        {/* Status filter tabs */}
        <div role="tablist" aria-label="Shipment status" className="flex w-full gap-1.5 overflow-x-auto pb-1">
          {[{ value: "all" as const, label: "All" }, ...SHIPMENT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label }))].map((tab) => {
            const active = statusFilter === tab.value;
            const count = statusCounts[tab.value] ?? 0;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.value)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border/80 bg-background/40 text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                    active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <Toolbar search={query} onSearch={setQuery} placeholder="Search order, tracking ID, customer, or phone">
          <div className="w-48">
            <Select<string>
              label="Courier"
              value={courierFilter}
              options={[{ value: "all", label: "All couriers" }, ...COURIERS.map((c) => ({ value: c, label: c }))]}
              onChange={setCourierFilter}
            />
          </div>
        </Toolbar>

        {/* Bulk action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/40 px-4 py-2.5 text-sm">
          <label className="flex cursor-pointer items-center gap-3">
            <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={toggleAll} aria-label="Select all shown shipments" />
            <span className="text-muted-foreground">
              {selectedVisible.length > 0 ? `${selectedVisible.length} selected` : `${visible.length} ${visible.length === 1 ? "shipment" : "shipments"} shown`}
            </span>
          </label>
          {selectedVisible.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyShipmentStatus(selectedShipments, "in_transit")}
                className="rounded-lg border border-border/80 bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Mark In transit
              </button>
              <button
                type="button"
                onClick={() => applyShipmentStatus(selectedShipments, "delivered")}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Mark Delivered
              </button>
              <button
                type="button"
                onClick={() => applyShipmentStatus(selectedShipments, "returned")}
                className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
              >
                Mark Returned
              </button>
              <button type="button" onClick={() => setSelected([])} className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                Clear
              </button>
              <button type="button" onClick={() => setPending(selectedShipments)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">
                Delete selected
              </button>
            </div>
          )}
        </div>

        {data.shipments.length === 0 ? (
          <EmptyState icon={Truck} title="No shipments yet" body="Create a shipment from a confirmed order to hand it to a courier." />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No shipments match"
            body="Try another status tab, courier partner, or search term."
            action={
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setCourierFilter("all");
                  setQuery("");
                }}
                className={BUTTON.secondary}
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <Table head={["Order / Tracking", "Courier", "Recipient", "COD", "Status", ""]}>
            {visible.map((s) => {
              const statusOpt = SHIPMENT_STATUS_OPTIONS.find((o) => o.value === s.status) ?? SHIPMENT_STATUS_OPTIONS[0];
              return (
                <Tr key={s.id}>
                  <Td className="lg:whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <Checkbox checked={selected.includes(s.id)} onCheckedChange={() => toggleOne(s.id)} aria-label={`Select shipment ${s.trackingCode}`} />
                      <div className="min-w-0">
                        <button type="button" onClick={() => setShipmentId(s.id)} className="block font-semibold hover:text-primary">
                          {s.orderNumber}
                        </button>
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-xs text-muted-foreground">{s.trackingCode}</span>
                          <button
                            type="button"
                            onClick={() => copyTracking(s)}
                            title="Copy tracking ID"
                            aria-label={`Copy tracking ID ${s.trackingCode}`}
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            {copiedId === s.id ? <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </Td>
                  <Td label="Courier" className="lg:whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Truck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {s.courier}
                    </span>
                  </Td>
                  <Td label="Recipient">
                    <span className="flex min-w-0 flex-col items-end text-right lg:items-start lg:text-left">
                      <span className="block font-medium">{s.recipient}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{s.phone}</span>
                      <span className="block max-w-[220px] truncate text-xs text-muted-foreground">{s.destination}</span>
                    </span>
                  </Td>
                  <Td label="COD" className="tabular-nums font-medium lg:whitespace-nowrap">
                    {s.codAmountMinor ? formatPrice(s.codAmountMinor, data.settings.currency) : <span className="text-muted-foreground">Prepaid</span>}
                  </Td>
                  <Td label="Status" className="lg:whitespace-nowrap">
                    <div className="flex items-center justify-end lg:justify-start">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Change status for shipment ${s.trackingCode}`}
                            className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${statusOpt.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${statusOpt.dot}`} aria-hidden="true" />
                            <span>{statusOpt.label}</span>
                            <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-44">
                          {SHIPMENT_STATUS_OPTIONS.map((opt) => (
                            <DropdownMenuItem
                              key={opt.value}
                              onSelect={() => applyShipmentStatus([s], opt.value)}
                              className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium"
                            >
                              <span className="flex items-center gap-2">
                                <span className={`h-2 w-2 rounded-full ${opt.dot}`} aria-hidden="true" />
                                {opt.label}
                              </span>
                              {s.status === opt.value && <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </Td>
                  <Td className="border-t border-border/50 pt-2.5 lg:border-0 lg:pt-3 lg:whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setShipmentId(s.id)}
                        title={`Manage shipment ${s.trackingCode}`}
                        aria-label={`Manage shipment ${s.trackingCode}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending([s])}
                        title={`Delete shipment ${s.trackingCode}`}
                        aria-label={`Delete shipment ${s.trackingCode}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <Sheet open={creating} title="New shipment" description="Pick a confirmed order. Contents, weight and cash to collect fill in automatically." onClose={() => setCreating(false)} width="max-w-2xl">
        {creating && <NewShipmentForm data={data} update={update} onClose={() => setCreating(false)} />}
      </Sheet>

      <Sheet open={!!shipment} title={shipment ? `Shipment ${shipment.trackingCode}` : "Shipment"} description={shipment ? `${shipment.courier} · ${shipment.orderNumber}` : undefined} onClose={() => setShipmentId(null)} width="max-w-xl">
        {shipment && <ShipmentDrawer key={shipment.id} shipment={shipment} data={data} update={update} onClose={() => setShipmentId(null)} />}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={pending && pending.length > 1 ? `Delete ${pending.length} shipments?` : `Delete shipment ${pending?.[0]?.trackingCode ?? ""}?`}
        body="The tracking records are removed. Order statuses do not change, so update the orders if needed."
        confirmLabel={pending && pending.length > 1 ? `Delete ${pending.length} shipments` : "Delete shipment"}
        onConfirm={() => {
          if (pending) {
            const ids = new Set(pending.map((s) => s.id));
            update((d) => ({ ...d, shipments: d.shipments.filter((s) => !ids.has(s.id)) }));
            setSelected((cur) => cur.filter((id) => !ids.has(id)));
          }
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

/* ============================ Coupons ============================ */

type CouponValues = {
  code: string;
  description: string;
  kind: CouponKind;
  value: string;
  minOrder: string;
  buyQty: string;
  getQty: string;
  scopeType: "all" | "category" | "product";
  scopeCategoryId: string;
  scopeProductId: string;
  usageLimit: string;
  expiresAt: string;
  active: boolean;
};

function couponToRule(v: CouponValues, data: DemoDataset, id: string, usedCount: number): CouponRule {
  const categoryName = data.categories.find((c) => c.id === v.scopeCategoryId)?.name ?? "";
  const scope: CouponRule["scope"] =
    v.scopeType === "category" ? { type: "category", categoryName } : v.scopeType === "product" ? { type: "product", productId: v.scopeProductId } : { type: "all" };
  const kind = v.kind;
  return {
    id,
    code: v.code.trim().toUpperCase(),
    description: v.description.trim(),
    kind,
    value: kind === "percent" ? Number(v.value) : kind === "fixed" ? toMinor(v.value) : kind === "buy_x_get_y" ? Number(v.value) || 100 : 0,
    minOrderMinor: kind === "buy_x_get_y" ? 0 : toMinor(v.minOrder),
    buyQty: kind === "buy_x_get_y" ? toInt(v.buyQty) : 1,
    getQty: kind === "buy_x_get_y" ? toInt(v.getQty) : 1,
    scope,
    usageLimit: v.usageLimit.trim() ? toInt(v.usageLimit) : null,
    usedCount,
    expiresAt: v.expiresAt || null,
    active: v.active
  };
}

/** A small cart of this store's products, to show what a coupon does. */
function previewCart(data: DemoDataset): CartLine[] {
  return data.products.slice(0, 3).map((p) => ({
    productId: p.id,
    name: p.name,
    categoryName: data.categories.find((c) => c.id === p.categoryId)?.name ?? "",
    unitMinor: p.priceMinor,
    quantity: 2
  }));
}

function CouponDrawer({ existing, data, onSave, onCancel }: { existing?: DemoCoupon; data: DemoDataset; onSave: (coupon: DemoCoupon) => void; onCancel: () => void }) {
  const scope = existing?.scope;
  const form = useEntityForm<CouponValues>(
    {
      code: existing?.code ?? "",
      description: existing?.description ?? "",
      kind: existing?.kind ?? "percent",
      value: existing ? (existing.kind === "fixed" ? fromMinor(existing.value) : String(existing.value)) : "",
      minOrder: existing ? fromMinor(existing.minOrderMinor) : "",
      buyQty: existing ? String(existing.buyQty) : "2",
      getQty: existing ? String(existing.getQty) : "1",
      scopeType: scope?.type ?? "all",
      scopeCategoryId: scope?.type === "category" ? (data.categories.find((c) => c.name === scope.categoryName)?.id ?? "") : (data.categories[0]?.id ?? ""),
      scopeProductId: scope?.type === "product" ? scope.productId : (data.products[0]?.id ?? ""),
      usageLimit: existing?.usageLimit ? String(existing.usageLimit) : "",
      expiresAt: existing?.expiresAt ?? "",
      active: existing?.active ?? true
    },
    couponSchema
  );
  const { values, errors, set, fail } = form;
  const kind = values.kind;
  const usesValue = kind === "percent" || kind === "fixed" || kind === "buy_x_get_y";
  const usesMinimum = kind === "percent" || kind === "fixed" || kind === "free_shipping";

  // The preview is built from the same rule the checkout will use.
  const today = todayIso();
  const previewRule = couponToRule(values, data, existing?.id ?? "preview", existing?.usedCount ?? 0);
  const previewResult = previewRule.code && (usesValue ? values.value.trim() !== "" : true)
    ? evaluateCoupon(previewRule, previewCart(data), data.zones[0]?.flatRateMinor ?? 0, today || "0000-00-00", data.settings.currency)
    : null;

  const submit = form.submit((v) => {
    const code = v.code.trim().toUpperCase();
    if (data.coupons.some((c) => c.code === code && c.id !== existing?.id)) return fail("code", "That code already exists.");
    onSave(couponToRule(v, data, existing?.id ?? newId("cp"), existing?.usedCount ?? 0));
  });

  return (
    <form id="coupon-form" onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="space-y-8 px-4 py-6 sm:px-6">
        <section className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          <Field label="Code" error={errors.code} hint="Shoppers type this">
            <input value={values.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className={`${INPUT} font-mono uppercase`} aria-invalid={!!errors.code} />
          </Field>
          <Field control>
            <Select<CouponKind>
              label="Offer type"
              value={kind}
              onChange={(v) => {
                set("kind", v);
                // Buy X, get Y defaults to free items, so the preview works straight away.
                if (v === "buy_x_get_y" && !values.value.trim()) set("value", "100");
              }}
              options={COUPON_KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label, description: o.description }))}
            />
          </Field>
          <Field label="Description" error={errors.description} className="sm:col-span-2">
            <input value={values.description} onChange={(e) => set("description", e.target.value)} placeholder="Shown to customers at checkout" className={INPUT} />
          </Field>
        </section>

        <section className="space-y-4">
          <h3 className="text-sm font-semibold">Offer</h3>
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {kind === "percent" && (
              <Field label="Percent off" error={errors.value}>
                <input inputMode="decimal" value={values.value} onChange={(e) => set("value", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.value} />
              </Field>
            )}
            {kind === "fixed" && (
              <Field label={`Amount off (${data.settings.currency})`} error={errors.value}>
                <input inputMode="decimal" value={values.value} onChange={(e) => set("value", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.value} />
              </Field>
            )}
            {kind === "buy_x_get_y" && (
              <>
                <Field label="Buy" error={errors.buyQty} hint="Items">
                  <input inputMode="numeric" value={values.buyQty} onChange={(e) => set("buyQty", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.buyQty} />
                </Field>
                <Field label="Get" error={errors.getQty} hint="Items discounted">
                  <input inputMode="numeric" value={values.getQty} onChange={(e) => set("getQty", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.getQty} />
                </Field>
                <Field label="Discount on the free items" error={errors.value} hint="100 = free" className="sm:col-span-2">
                  <input inputMode="decimal" value={values.value} onChange={(e) => set("value", e.target.value)} placeholder="100" className={`${INPUT} tabular-nums`} aria-invalid={!!errors.value} />
                </Field>
              </>
            )}
            {usesMinimum && (
              <Field label={`Minimum spend (${data.settings.currency})`} error={errors.minOrder} hint="0 for none">
                <input inputMode="decimal" value={values.minOrder} onChange={(e) => set("minOrder", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.minOrder} />
              </Field>
            )}
          </div>
        </section>

        {kind !== "free_shipping" && (
          <section className="space-y-4">
            <h3 className="text-sm font-semibold">Applies to</h3>
            <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
              <Field control>
                <Select<"all" | "category" | "product">
                  label="Items"
                  value={values.scopeType}
                  onChange={(v) => set("scopeType", v)}
                  options={[
                    { value: "all", label: "Every item in the cart" },
                    { value: "category", label: "Items in a category" },
                    { value: "product", label: "One product" }
                  ]}
                />
              </Field>
              {values.scopeType === "category" && (
                <Field control error={errors.scopeCategoryId}>
                  <Select<string> label="Category" value={values.scopeCategoryId} onChange={(v) => set("scopeCategoryId", v)} options={data.categories.map((c) => ({ value: c.id, label: c.name }))} />
                </Field>
              )}
              {values.scopeType === "product" && (
                <Field control error={errors.scopeProductId}>
                  <Select<string> label="Product" value={values.scopeProductId} onChange={(v) => set("scopeProductId", v)} options={data.products.map((p) => ({ value: p.id, label: p.name }))} />
                </Field>
              )}
            </div>
          </section>
        )}

        <section className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          <Field label="Usage limit" error={errors.usageLimit} hint="Blank for unlimited">
            <input inputMode="numeric" value={values.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.usageLimit} />
          </Field>
          <Field control error={errors.expiresAt}>
            <DatePicker label="Expires on" value={values.expiresAt} onChange={(v) => set("expiresAt", v)} invalid={!!errors.expiresAt} placeholder="No expiry" />
          </Field>
          <div className="sm:col-span-2">
            <Toggle checked={values.active} onChange={(v) => set("active", v)} label="Active" description="Turn off to pause this code without deleting it." />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Preview</h3>
          <div className="rounded-xl border border-border/80 bg-background/40 p-4 text-sm">
            <p className="font-medium">{previewRule.code || "CODE"}: {describeCoupon(previewRule, data.settings.currency)}</p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Example cart: 2 each of three products</p>
            {previewResult ? (
              previewResult.valid ? (
                <p className="mt-1 text-emerald-600">
                  Applies: {previewResult.summary}. Discount <span className="font-semibold tabular-nums">{formatPrice(previewResult.discountMinor, data.settings.currency)}</span>
                </p>
              ) : (
                <p className="mt-1 text-amber-600">{previewResult.reason}</p>
              )
            ) : (
              <p className="mt-1 text-muted-foreground">Fill in the offer to see how it applies to a cart.</p>
            )}
          </div>
        </section>
      </div>
      <SheetFooter>
        <button type="button" onClick={onCancel} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" form="coupon-form" className={BUTTON.primary}>{existing ? "Save coupon" : "Create coupon"}</button>
      </SheetFooter>
    </form>
  );
}

export function CouponsPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [sheet, setSheet] = useState<{ mode: "new" } | { mode: "edit"; id: string } | null>(null);
  const [pending, setPending] = useState<DemoCoupon | null>(null);
  const editing = sheet?.mode === "edit" ? data.coupons.find((c) => c.id === sheet.id) : undefined;
  const redeemed = data.coupons.reduce((s, c) => s + c.usedCount, 0);

  function save(coupon: DemoCoupon) {
    update((d) => ({
      ...d,
      coupons: d.coupons.some((c) => c.id === coupon.id) ? d.coupons.map((c) => (c.id === coupon.id ? coupon : c)) : [coupon, ...d.coupons]
    }));
    setSheet(null);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        <StatCard label="Offers" value={String(data.coupons.length)} hint={`${data.coupons.filter((c) => c.active).length} active`} icon={Ticket} />
        <StatCard label="Redemptions" value={String(redeemed)} hint="All time" />
        <StatCard label="Buy X, get Y" value={String(data.coupons.filter((c) => c.kind === "buy_x_get_y").length)} hint="Multi-item deals" />
      </div>

      <Panel
        title="Coupons and offers"
        description="Percentage and fixed discounts, free shipping, and buy X get Y deals on products or categories."
        action={
          <button type="button" onClick={() => setSheet({ mode: "new" })} className={BUTTON.primary}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New offer
          </button>
        }
      >
        {data.coupons.length === 0 ? (
          <EmptyState icon={Ticket} title="No offers yet" body="Create a coupon or a buy X, get Y deal to run a promotion." />
        ) : (
          <Table head={["Code", "Offer", "Type", "Used", "Status", ""]}>
            {data.coupons.map((c) => (
              <Tr key={c.id}>
                <Td>
                  <p className="font-mono font-semibold">{c.code}</p>
                  <p className="text-xs text-muted-foreground">{c.description || "No description"}</p>
                </Td>
                <Td label="Offer" className="text-right text-sm">{describeCoupon(c, data.settings.currency)}</Td>
                <Td label="Type">
                  <Pill tone="info">{COUPON_KIND_OPTIONS.find((o) => o.value === c.kind)?.label ?? c.kind}</Pill>
                </Td>
                <Td label="Used" className="tabular-nums">
                  {c.usedCount}
                  {c.usageLimit ? <span className="text-muted-foreground"> / {c.usageLimit}</span> : null}
                </Td>
                <Td label="Status">
                  <button
                    type="button"
                    onClick={() => update((d) => ({ ...d, coupons: d.coupons.map((x) => (x.id === c.id ? { ...x, active: !x.active } : x)) }))}
                    aria-label={`${c.active ? "Deactivate" : "Activate"} ${c.code}`}
                    className="transition-opacity hover:opacity-80"
                  >
                    <Pill tone={c.active ? "good" : "neutral"}>{c.active ? "Active" : "Inactive"}</Pill>
                  </button>
                </Td>
                <Td>
                  <RowActions name={`coupon ${c.code}`} onEdit={() => setSheet({ mode: "edit", id: c.id })} onDelete={() => setPending(c)} />
                </Td>
              </Tr>
            ))}
          </Table>
        )}
      </Panel>

      <Sheet open={sheet !== null && (sheet.mode === "new" || !!editing)} title={editing ? `Edit ${editing.code}` : "New offer"} description="Pick the offer type first. The fields below change to match." onClose={() => setSheet(null)} width="max-w-2xl">
        {sheet !== null && <CouponDrawer key={sheet.mode === "edit" ? sheet.id : "new"} existing={editing} data={data} onSave={save} onCancel={() => setSheet(null)} />}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending?.code ?? "coupon"}?`}
        body="Customers can no longer use this code. Orders that used it keep the discount."
        confirmLabel="Delete coupon"
        onConfirm={() => {
          if (pending) update((d) => ({ ...d, coupons: d.coupons.filter((c) => c.id !== pending.id) }));
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

export function SalesPanel({ feature, data, update }: { feature: "orders" | "couriers" | "coupons"; data: DemoDataset; update: DemoUpdate }) {
  if (feature === "orders") return <OrdersPanel data={data} update={update} />;
  if (feature === "couriers") return <CouriersPanel data={data} update={update} />;
  return <CouponsPanel data={data} update={update} />;
}
