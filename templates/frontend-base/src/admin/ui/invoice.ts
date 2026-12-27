import { formatPrice } from "@/lib/format";
import { formatDisplayDate } from "@/lib/dates";
import type { DemoDataset, DemoOrder, DemoShipment } from "../demo/dataset";
import { PAYMENT_METHOD_LABEL } from "../demo/schemas";

function esc(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function invoicePageHtml(order: DemoOrder, data: DemoDataset, shipment?: DemoShipment): string {
  const { settings } = data;
  const currency = order.currency || settings.currency;
  const codDue = order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? order.totalMinor : 0;

  const itemRows = order.items
    .map(
      (item, idx) => `
      <tr>
        <td class="num">${idx + 1}</td>
        <td>
          <div class="item-name">${esc(item.name)}</div>
          <div class="item-sku">SKU: ${esc(item.sku)}</div>
        </td>
        <td class="num">${item.quantity}</td>
        <td class="num">${esc(formatPrice(item.unitMinor, currency))}</td>
        <td class="num strong">${esc(formatPrice(item.unitMinor * item.quantity, currency))}</td>
      </tr>`
    )
    .join("");

  return `
  <section class="invoice-page">
    <header class="inv-header">
      <div>
        <h1 class="store-name">${esc(settings.storeName || data.storeName)}</h1>
        ${settings.legalName ? `<p class="muted">${esc(settings.legalName)}</p>` : ""}
        <p class="muted">${esc(settings.address)}${settings.city ? `, ${esc(settings.city)}` : ""}</p>
        <p class="muted">${esc(settings.phone)}${settings.email ? ` · ${esc(settings.email)}` : ""}</p>
        ${settings.taxNumber ? `<p class="muted">Tax / BIN: ${esc(settings.taxNumber)}</p>` : ""}
      </div>
      <div class="inv-meta">
        <div class="inv-title">INVOICE</div>
        <div><span class="muted">Order:</span> <strong>${esc(order.orderNumber)}</strong></div>
        <div><span class="muted">Date:</span> ${esc(formatDisplayDate(order.createdAt))}</div>
        <div class="badges">
          <span class="badge">${esc(order.status.toUpperCase())}</span>
          <span class="badge badge-outline">${esc(order.paymentStatus.toUpperCase())}</span>
        </div>
      </div>
    </header>

    <div class="info-grid">
      <div class="info-box">
        <div class="box-label">Bill / Ship To</div>
        <div class="strong">${esc(order.customer)}</div>
        <div>${esc(order.phone)}</div>
        ${order.email ? `<div class="muted">${esc(order.email)}</div>` : ""}
        <div>${esc(order.address)}${order.city ? `, ${esc(order.city)}` : ""}</div>
      </div>
      <div class="info-box">
        <div class="box-label">Payment & Dispatch</div>
        <div><span class="muted">Method:</span> ${esc(PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod)}</div>
        <div><span class="muted">Payment status:</span> ${esc(order.paymentStatus)}</div>
        ${
          shipment
            ? `<div><span class="muted">Courier:</span> <strong>${esc(shipment.courier)}</strong></div>
               <div><span class="muted">Tracking ID:</span> <span class="mono">${esc(shipment.trackingCode)}</span></div>`
            : `<div><span class="muted">Courier:</span> Not assigned</div>`
        }
      </div>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th class="num" style="width: 36px">#</th>
          <th>Item</th>
          <th class="num" style="width: 72px">Qty</th>
          <th class="num" style="width: 110px">Unit price</th>
          <th class="num" style="width: 120px">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <div class="totals-wrap">
      <div class="notes-box">
        ${
          order.notes
            ? `<div class="box-label">Notes</div><p>${esc(order.notes)}</p>`
            : `<div class="box-label">Thank you</div><p class="muted">Thank you for shopping with ${esc(settings.storeName || data.storeName)}. Keep this invoice for support or returns.</p>`
        }
      </div>
      <dl class="totals">
        <div><dt>Subtotal</dt><dd>${esc(formatPrice(order.subtotalMinor, currency))}</dd></div>
        ${order.discountMinor > 0 ? `<div><dt>Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ""}</dt><dd>−${esc(formatPrice(order.discountMinor, currency))}</dd></div>` : ""}
        <div><dt>Shipping</dt><dd>${esc(formatPrice(order.shippingMinor, currency))}</dd></div>
        ${order.taxMinor > 0 ? `<div><dt>Tax</dt><dd>${esc(formatPrice(order.taxMinor, currency))}</dd></div>` : ""}
        <div class="grand"><dt>Grand total</dt><dd>${esc(formatPrice(order.totalMinor, currency))}</dd></div>
        ${codDue > 0 ? `<div class="cod"><dt>COD amount due</dt><dd>${esc(formatPrice(codDue, currency))}</dd></div>` : ""}
      </dl>
    </div>

    <footer class="inv-footer">
      <span>${esc(settings.storeName || data.storeName)} · Generated ${esc(new Date().toLocaleDateString())}</span>
      <span>Order ${esc(order.orderNumber)}</span>
    </footer>
  </section>`;
}

/**
 * Opens a clean print-ready browser window containing one formatted invoice per order.
 * Works for a single order, checkbox-selected orders, or all orders of a chosen status.
 */
export function printOrderInvoices(orders: DemoOrder[], data: DemoDataset, title?: string): boolean {
  if (typeof window === "undefined" || orders.length === 0) return false;
  const popup = window.open("", "_blank", "width=920,height=720");
  if (!popup) return false;

  const shipmentByOrder = new Map(data.shipments.map((s) => [s.orderId, s]));
  const pages = orders.map((order) => invoicePageHtml(order, data, shipmentByOrder.get(order.id))).join("");
  const docTitle = title || (orders.length === 1 ? `Invoice ${orders[0].orderNumber}` : `Invoices (${orders.length} orders)`);

  popup.document.open();
  popup.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(docTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: #111827;
      background: #f3f4f6;
      font-size: 13px;
      line-height: 1.5;
    }
    .toolbar {
      max-width: 794px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: #111827;
      color: #fff;
      border-radius: 10px;
    }
    .toolbar button {
      border: 0;
      border-radius: 7px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-print { background: #fff; color: #111827; }
    .btn-close { background: rgba(255,255,255,0.16); color: #fff; margin-left: 8px; }
    .invoice-page {
      max-width: 794px;
      margin: 0 auto 20px;
      padding: 36px 40px;
      background: #fff;
      border-radius: 10px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.06);
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .inv-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      border-bottom: 2px solid #111827;
      padding-bottom: 18px;
    }
    .store-name { margin: 0 0 4px; font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
    .inv-meta { text-align: right; }
    .inv-title { font-size: 20px; font-weight: 800; letter-spacing: 0.08em; margin-bottom: 6px; }
    .badges { margin-top: 8px; display: flex; gap: 6px; justify-content: flex-end; }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      background: #111827;
      color: #fff;
      letter-spacing: 0.04em;
    }
    .badge-outline { background: #f3f4f6; color: #111827; border: 1px solid #d1d5db; }
    .muted { color: #6b7280; margin: 1px 0; }
    .strong { font-weight: 700; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .info-box {
      padding: 14px 16px;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #f9fafb;
    }
    .box-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6b7280;
      margin-bottom: 6px;
    }
    .items-table { width: 100%; border-collapse: collapse; }
    .items-table th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #4b5563;
      border-bottom: 1.5px solid #d1d5db;
      padding: 8px 10px;
      background: #f9fafb;
    }
    .items-table td {
      padding: 10px;
      border-bottom: 1px solid #e5e7eb;
      vertical-align: top;
    }
    .item-name { font-weight: 600; }
    .item-sku { font-size: 11px; color: #6b7280; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .totals-wrap {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 24px;
      align-items: start;
    }
    .notes-box p { margin: 0; font-size: 12px; }
    .totals { margin: 0; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
    .totals div {
      display: flex;
      justify-content: space-between;
      padding: 8px 14px;
      border-bottom: 1px solid #f3f4f6;
      font-variant-numeric: tabular-nums;
    }
    .totals dt { color: #4b5563; }
    .totals dd { margin: 0; font-weight: 600; }
    .totals .grand {
      background: #111827;
      color: #fff;
      font-size: 14px;
      font-weight: 700;
      border-bottom: 0;
    }
    .totals .grand dt, .totals .grand dd { color: #fff; }
    .totals .cod {
      background: #fef3c7;
      color: #92400e;
      font-weight: 700;
      border-bottom: 0;
    }
    .totals .cod dt, .totals .cod dd { color: #92400e; }
    .inv-footer {
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #e5e7eb;
      padding-top: 12px;
      font-size: 11px;
      color: #6b7280;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .invoice-page {
        box-shadow: none;
        border-radius: 0;
        margin: 0;
        padding: 20px 24px;
        page-break-after: always;
      }
      .invoice-page:last-of-type { page-break-after: auto; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${esc(docTitle)}</strong> · Ready to print</span>
    <div>
      <button class="btn-print" onclick="window.print()">Print / Save PDF</button>
      <button class="btn-close" onclick="window.close()">Close</button>
    </div>
  </div>
  ${pages}
  <script>window.addEventListener("load", () => { setTimeout(() => { window.print(); }, 250); });</script>
</body>
</html>`);
  popup.document.close();
  return true;
}
