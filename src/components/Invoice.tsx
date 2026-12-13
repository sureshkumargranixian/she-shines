import type { Order, OrderItem } from "@prisma/client";
import { getSettings } from "@/lib/settings";
import { formatDate, formatINR } from "@/lib/utils";
import { PrintButton } from "./PrintButton";

/** Printable tax invoice — use the browser's "Save as PDF" to download. */
export async function Invoice({ order }: { order: Order & { items: OrderItem[] } }) {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-[13px] text-ink sm:p-10 print:p-0">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <p className="text-sm text-ink-soft">Use “Save as PDF” in the print dialog to download.</p>
        <PrintButton />
      </div>
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="font-display text-2xl tracking-[0.2em]">SHE ✦ SHINES</p>
          <p className="mt-2 max-w-xs text-ink-soft">{s.general.address}</p>
          <p className="text-ink-soft">{s.general.supportPhone} · {s.general.supportEmail}</p>
          {s.general.gstin && <p className="text-ink-soft">GSTIN: {s.general.gstin}</p>}
        </div>
        <div className="text-right">
          <h1 className="font-display text-3xl">Invoice</h1>
          <p className="mt-2">Invoice no. <b>INV-{order.orderNumber}</b></p>
          <p>Order {order.orderNumber}</p>
          <p>Date {formatDate(order.placedAt)}</p>
        </div>
      </div>
      <div className="grid gap-6 border-b border-line py-6 sm:grid-cols-2">
        <div>
          <p className="mb-1 font-medium">Bill & ship to</p>
          <p className="text-ink-soft">{order.shipName}<br />{order.shipHouse}, {order.shipStreet}, {order.shipArea}<br />{order.shipCity}, {order.shipDistrict}, {order.shipState} – {order.shipPincode}<br />+91 {order.shipPhone}</p>
        </div>
        <div className="sm:text-right">
          <p className="mb-1 font-medium">Payment</p>
          <p className="text-ink-soft">{order.paymentMethod === "COD" ? "Cash on Delivery" : order.paymentMethod}<br />Status: {order.paymentStatus.replace("_", " ").toLowerCase()}</p>
        </div>
      </div>
      <table className="mt-6 w-full">
        <thead><tr className="border-b border-line text-left text-ink-soft"><th className="py-2">Item</th><th className="py-2">SKU</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Amount</th></tr></thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id} className="border-b border-line/60"><td className="py-2">{i.name}{i.variantLabel ? ` (${i.variantLabel})` : ""}</td><td className="py-2">{i.sku}</td><td className="py-2 text-right">{i.quantity}</td><td className="py-2 text-right">{formatINR(i.price)}</td><td className="py-2 text-right">{formatINR(i.total)}</td></tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto mt-4 w-64 space-y-1">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
        {order.discount > 0 && <div className="flex justify-between"><dt>Discount ({order.couponCode})</dt><dd>−{formatINR(order.discount)}</dd></div>}
        <div className="flex justify-between"><dt>Shipping</dt><dd>{formatINR(order.shippingFee)}</dd></div>
        {order.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatINR(order.codFee)}</dd></div>}
        <div className="flex justify-between border-t border-line pt-1 text-base font-semibold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
      </dl>
      <p className="mt-10 text-center text-xs text-muted">Prices are inclusive of applicable taxes. Thank you for shopping with SHE SHINES.</p>
    </div>
  );
}
