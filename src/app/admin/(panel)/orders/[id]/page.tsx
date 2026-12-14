import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { STATUS_FLOW } from "@/lib/orders";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge, PageHeader, Panel, StatusBadge, humanize } from "@/components/admin/ui";
import { OrderAdminActions } from "@/components/admin/OrderAdminActions";

export const metadata = { title: "Order" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("orders");
  const o = await db.order.findUnique({
    where: { id: (await params).id },
    include: {
      items: true,
      history: { orderBy: { createdAt: "desc" } },
      payments: { orderBy: { createdAt: "desc" } },
      returns: { orderBy: { createdAt: "desc" } },
      customer: { select: { id: true, name: true, phone: true, email: true, _count: { select: { orders: true } } } },
    },
  });
  if (!o) notFound();
  const refunded = o.payments.reduce((s, p) => s + p.refundedAmount, 0);
  const canRefund = (["PAID", "PARTIALLY_REFUNDED"].includes(o.paymentStatus) || (o.paymentMethod === "COD" && o.status === "DELIVERED")) && refunded < o.total;

  return (
    <>
      <PageHeader
        title={`Order ${o.orderNumber}`}
        description={`Placed ${formatDate(o.placedAt, true)} · ${o.items.reduce((s, i) => s + i.quantity, 0)} items${o.invoiceNumber ? ` · Invoice ${o.invoiceNumber}` : ""}`}
        back={{ href: "/admin/orders", label: "Orders" }}
        actions={
          <>
            {o.isDemo && <Badge>Demo order</Badge>}
            <StatusBadge status={o.status} />
            <StatusBadge status={o.paymentStatus} />
            <a href={withBase(`/admin/invoice/${o.id}`)} target="_blank" rel="noopener" className="btn-outline btn-sm"><Printer className="size-4" /> Invoice</a>
            {o.status !== "PENDING" && <a href={withBase(`/api/admin/orders/${o.id}/invoice`)} download className="btn-gold btn-sm" data-testid="admin-invoice-pdf"><Download className="size-4" /> PDF</a>}
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Items" bodyClass="p-0">
            <ul className="divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 px-5 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.image ? <img src={withBase(i.image)} alt="" className="size-14 rounded-xl object-cover ring-1 ring-line" /> : <span className="size-14 rounded-xl bg-mist" />}
                  <div className="min-w-0 flex-1 text-sm">
                    {i.productId ? <NextLink href={`/admin/products/${i.productId}`} className="font-medium hover:text-champagne-deep">{i.name}</NextLink> : <span className="font-medium">{i.name}</span>}
                    <p className="text-xs text-muted">{i.sku}{i.variantLabel && ` · ${i.variantLabel}`}</p>
                  </div>
                  <div className="text-right text-sm tabular-nums">
                    <p>{formatINR(i.price)} × {i.quantity}</p>
                    <p className="font-medium">{formatINR(i.total)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-line px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-ink-soft">MRP total</dt><dd className="tabular-nums">{formatINR(o.mrpTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd className="tabular-nums">{formatINR(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between text-success"><dt>Coupon {o.couponCode}</dt><dd className="tabular-nums">−{formatINR(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-ink-soft">Delivery ({o.shippingMethod})</dt><dd className="tabular-nums">{o.shippingFee ? formatINR(o.shippingFee) : "Free"}</dd></div>
              {o.codFee > 0 && <div className="flex justify-between"><dt className="text-ink-soft">COD fee</dt><dd className="tabular-nums">{formatINR(o.codFee)}</dd></div>}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatINR(o.total)}</dd></div>
              {refunded > 0 && <div className="flex justify-between text-danger"><dt>Refunded</dt><dd className="tabular-nums">−{formatINR(refunded)}</dd></div>}
            </dl>
          </Panel>

          <OrderAdminActions
            order={{
              id: o.id, status: o.status, next: STATUS_FLOW[o.status], courier: o.courier || "", trackingNumber: o.trackingNumber || "", trackingUrl: o.trackingUrl || "",
              estimatedDelivery: o.estimatedDelivery ? o.estimatedDelivery.toISOString().slice(0, 10) : "", adminNote: o.adminNote || "", refundable: canRefund ? o.total - refunded : 0,
              paymentMethod: o.paymentMethod,
            }}
          />

          <Panel title="Timeline">
            <ol className="relative space-y-4 border-l border-line pl-5">
              {o.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[1.6rem] top-1 size-2.5 rounded-full bg-champagne ring-4 ring-white" />
                  <p className="text-sm"><StatusBadge status={h.status} /> <span className="ml-1 text-ink-soft">{h.note}</span></p>
                  <p className="mt-0.5 text-xs text-muted">{formatDate(h.createdAt, true)}{h.by && ` · ${h.by}`}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Customer">
            <p className="font-medium">{o.customer.name || o.shipName}</p>
            <p className="text-sm text-ink-soft">{o.customer.phone}{o.customer.email && ` · ${o.customer.email}`}</p>
            <p className="mt-1 text-xs text-muted">{o.customer._count.orders} orders in total</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <NextLink href={`/admin/customers/${o.customer.id}`} className="btn-outline btn-sm">View customer</NextLink>
              <a href={`https://wa.me/91${o.shipPhone}?text=${encodeURIComponent(`Hi ${o.shipName}, this is SHE SHINES about your order ${o.orderNumber}.`)}`} target="_blank" rel="noopener" className="btn-ghost btn-sm">WhatsApp</a>
            </div>
          </Panel>
          <Panel title="Delivery address">
            <address className="text-sm not-italic leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">{o.shipName}</span><br />
              {o.shipHouse}, {o.shipStreet}<br />{o.shipArea}, {o.shipCity}<br />{o.shipDistrict}, {o.shipState} – {o.shipPincode}<br />Phone {o.shipPhone}
            </address>
            {o.estimatedDelivery && <p className="mt-3 text-xs text-muted">Estimated delivery {formatDate(o.estimatedDelivery)}</p>}
            {o.customerNote && <p className="mt-3 rounded-xl bg-blush/60 p-3 text-sm">Note from customer: {o.customerNote}</p>}
          </Panel>
          <Panel title="Billing details">
            {o.billName ? (
              <address className="text-sm not-italic leading-relaxed text-ink-soft">
                {o.billBusinessName && <><span className="font-medium text-ink">{o.billBusinessName}</span><br /></>}
                <span className={o.billBusinessName ? "" : "font-medium text-ink"}>{o.billName}</span><br />
                {o.billAddress}<br />{o.billCity}, {o.billState} – {o.billPincode}<br />Phone {o.billPhone}
              </address>
            ) : (
              <p className="text-sm text-ink-soft">Same as delivery address</p>
            )}
            {o.billGstin ? <p className="mt-3 inline-flex rounded-full bg-champagne-light px-3 py-1 text-xs font-medium text-champagne-deep">Business invoice · GSTIN {o.billGstin}</p> : <p className="mt-3 text-xs text-muted">No customer GSTIN (consumer invoice)</p>}
          </Panel>
          <Panel title="Payment">
            <p className="text-sm">{o.paymentMethod === "COD" ? "Cash on Delivery" : humanize(o.paymentMethod)} · <StatusBadge status={o.paymentStatus} /></p>
            <ul className="mt-3 space-y-2 text-xs text-ink-soft">
              {o.payments.map((p) => (
                <li key={p.id} className="rounded-xl bg-mist p-3">
                  <p className="font-medium text-ink">{p.provider === "cod" ? "Cash on Delivery" : "Razorpay"} · {formatINR(p.amount)}</p>
                  {p.providerPaymentId && <p>Payment ID {p.providerPaymentId}</p>}
                  {p.providerOrderId && <p>Gateway order {p.providerOrderId}</p>}
                  {p.method && <p>Method {p.method}</p>}
                  <p>{humanize(p.status)}{p.refundedAmount > 0 && ` · refunded ${formatINR(p.refundedAmount)}`} · {formatDate(p.createdAt, true)}</p>
                </li>
              ))}
            </ul>
          </Panel>
          {o.returns.length > 0 && (
            <Panel title="Return requests">
              {o.returns.map((r) => (
                <div key={r.id} className="text-sm">
                  <p><StatusBadge status={r.status} /> <span className="ml-1">{humanize(r.type)}: {r.reason}</span></p>
                  {r.details && <p className="mt-1 text-ink-soft">{r.details}</p>}
                  <NextLink href="/admin/returns" className="mt-2 inline-block text-xs text-champagne-deep hover:underline">Manage returns</NextLink>
                </div>
              ))}
            </Panel>
          )}
          {o.cancelReason && <Panel title="Cancellation reason"><p className="text-sm">{o.cancelReason}</p></Panel>}
        </aside>
      </div>
    </>
  );
}
