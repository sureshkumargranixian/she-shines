import { withBase } from "@/lib/base-path";
import Image from "@/components/AppImage";
import Link from "next/link";
import type { Order, OrderItem, OrderStatusHistory, ReturnRequest, Payment } from "@prisma/client";
import { Check, Download, ExternalLink, FileText } from "lucide-react";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, cn, formatDate, formatINR } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { OrderActions } from "./OrderActions";

type FullOrder = Order & { items: OrderItem[]; history: OrderStatusHistory[]; returns: ReturnRequest[]; payments: Payment[] };
const TRACK = ["CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as const;

export async function OrderDetail({ order, compact = false }: { order: FullOrder; compact?: boolean }) {
  const s = await getSettings();
  const idx = TRACK.indexOf(order.status as (typeof TRACK)[number]);
  const off = ["CANCELLED", "RETURNED", "REFUNDED", "PENDING"].includes(order.status);
  const deliveredAt = order.history.find((h) => h.status === "DELIVERED")?.createdAt;
  const canCancel = s.returns.cancellableStatuses.includes(order.status);
  const canReturn = order.status === "DELIVERED" && !!deliveredAt && Date.now() - deliveredAt.getTime() < s.returns.returnWindowDays * 86400000 && !order.returns.some((r) => r.status !== "REJECTED");
  return (
    <div className="space-y-5">
      {!compact && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl">Order {order.orderNumber}</h1>
            <p className="mt-1 text-sm text-ink-soft">
              Placed {formatDate(order.placedAt, true)} · {PAYMENT_STATUS_LABEL[order.paymentStatus]}
              {order.invoiceNumber && <> · Invoice {order.invoiceNumber}</>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {order.status !== "PENDING" && (
              <a href={withBase(`/api/account/orders/${encodeURIComponent(order.orderNumber)}/invoice`)} download className="btn-gold btn-sm" data-testid="order-invoice-pdf">
                <Download className="size-4" /> Download invoice
              </a>
            )}
            <Link href={`/account/orders/${order.orderNumber}/invoice`} target="_blank" className="btn-outline btn-sm">
              <FileText className="size-4" /> View
            </Link>
            <OrderActions orderNumber={order.orderNumber} canCancel={canCancel} canReturn={canReturn} items={order.items.map((i) => i.name)} />
          </div>
        </div>
      )}

      <div className="rounded-[22px] border border-line p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium">
            Status: <span className={cn(off ? "text-rose" : "text-success")}>{ORDER_STATUS_LABEL[order.status]}</span>
          </p>
          {order.estimatedDelivery && !off && order.status !== "DELIVERED" && <p className="text-sm text-ink-soft">Expected by {formatDate(order.estimatedDelivery)}</p>}
        </div>
        {!off && (
          <ol className="mt-5 grid grid-cols-5 gap-1" aria-label="Order progress">
            {TRACK.map((st, i) => (
              <li key={st} className="text-center">
                <span className={cn("mx-auto grid size-8 place-items-center rounded-full text-xs", i <= idx ? "bg-success text-white" : "bg-mist text-muted")}>{i <= idx ? <Check className="size-4" /> : i + 1}</span>
                <span className="mt-1.5 block text-[11px] leading-tight text-ink-soft sm:text-xs">{ORDER_STATUS_LABEL[st]}</span>
              </li>
            ))}
          </ol>
        )}
        {order.trackingNumber && (
          <p className="mt-5 rounded-xl bg-mist px-4 py-3 text-sm">
            {order.courier || "Courier"} · Tracking no. <b>{order.trackingNumber}</b>
            {order.trackingUrl && (
              <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-champagne-deep underline">
                Track shipment <ExternalLink className="size-3.5" />
              </a>
            )}
          </p>
        )}
        {order.cancelReason && order.status === "CANCELLED" && <p className="mt-3 text-sm text-ink-soft">Reason: {order.cancelReason}</p>}
        {!compact && order.history.length > 0 && (
          <ul className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
            {[...order.history].reverse().map((h) => (
              <li key={h.id} className="flex gap-3">
                <span className="w-36 shrink-0 text-muted">{formatDate(h.createdAt, true)}</span>
                <span>
                  {ORDER_STATUS_LABEL[h.status]}
                  {h.note && <span className="text-ink-soft"> — {h.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {order.returns.length > 0 && (
        <div className="rounded-[22px] border border-line p-5">
          <h2 className="font-medium">Return request</h2>
          {order.returns.map((r) => (
            <p key={r.id} className="mt-2 text-sm text-ink-soft">
              {formatDate(r.createdAt)} · {r.reason} · <b className="text-ink">{r.status.replace("_", " ").toLowerCase()}</b>
              {r.refundAmount ? ` · Refund ${formatINR(r.refundAmount)}` : ""}
              {r.adminNote && <span className="block">Note from us: {r.adminNote}</span>}
            </p>
          ))}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
        <div className="rounded-[22px] border border-line p-5">
          <h2 className="mb-3 font-medium">Items</h2>
          <ul className="divide-y divide-line">
            {order.items.map((i) => (
              <li key={i.id} className="flex gap-3 py-3">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-mist">{i.image && <Image src={i.image} alt="" fill sizes="64px" className="object-cover" />}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{i.name}</span>
                  <span className="block text-muted">
                    {i.variantLabel ? `${i.variantLabel} · ` : ""}Qty {i.quantity} · {i.sku}
                  </span>
                </span>
                <span className="text-sm font-medium">{formatINR(i.total)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-5">
          <div className="rounded-[22px] border border-line p-5 text-sm">
            <h2 className="mb-2 font-medium">Delivering to</h2>
            <p className="text-ink-soft">
              {order.shipName}, +91 {order.shipPhone}
              <br />
              {order.shipHouse}, {order.shipStreet}, {order.shipArea}
              <br />
              {order.shipCity}, {order.shipDistrict}, {order.shipState} – {order.shipPincode}
            </p>
          </div>
          <div className="rounded-[22px] border border-line p-5 text-sm">
            <h2 className="mb-2 font-medium">Payment</h2>
            <dl className="space-y-1.5">
              <div className="flex justify-between"><dt className="text-ink-soft">Items</dt><dd>{formatINR(order.subtotal)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between text-success"><dt>Coupon {order.couponCode}</dt><dd>−{formatINR(order.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-ink-soft">Delivery</dt><dd>{order.shippingFee ? formatINR(order.shippingFee) : "Free"}</dd></div>
              {order.codFee > 0 && <div className="flex justify-between"><dt className="text-ink-soft">COD fee</dt><dd>{formatINR(order.codFee)}</dd></div>}
              <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
              <div className="flex justify-between text-ink-soft"><dt>Method</dt><dd>{order.paymentMethod === "COD" ? "Cash on Delivery" : order.paymentMethod}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
