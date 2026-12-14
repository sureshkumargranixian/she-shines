import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { Download } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { orderWhere, ORDER_STATUSES } from "@/lib/admin/order-filters";
import { cancelUnpaidOrders } from "@/lib/orders";
import { formatDate, formatINR, PAYMENT_STATUS_LABEL } from "@/lib/utils";
import { Badge, Empty, PageHeader, Pager, StatusBadge, Table, humanize } from "@/components/admin/ui";
import { QueryFilters } from "@/components/admin/QueryFilters";

export const metadata = { title: "Orders" };
const PAGE = 30;

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdminPage("orders");
  await cancelUnpaidOrders({ olderThanMinutes: 30 }).catch(() => {});
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = orderWhere(sp);
  const [orders, total, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { placedAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { _count: { select: { items: true } } } }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const c = (s: string) => counts.find((x) => x.status === s)?._count || 0;
  const qs = (p: number) => `/admin/orders?${new URLSearchParams({ ...sp, page: String(p) })}`;
  const tab = (s: string, label: string, n?: number) => {
    const on = (sp.status || "") === s;
    const q = new URLSearchParams({ ...sp, status: s });
    q.delete("page");
    if (!s) q.delete("status");
    return (
      <NextLink key={s} href={`/admin/orders?${q}`} className={on ? "chip chip-active" : "chip"}>
        {label} {n !== undefined && <span className={on ? "text-white/70" : "text-muted"}>{n}</span>}
      </NextLink>
    );
  };
  const exportQs = new URLSearchParams(sp);
  exportQs.delete("page");
  return (
    <>
      <PageHeader
        title="Orders"
        description="Search, filter and update orders. Open an order to change its status, add tracking, print the invoice or refund."
        actions={<a href={withBase(`/api/admin/orders/export?${exportQs}`)} className="btn-outline"><Download className="size-4" /> Export CSV</a>}
      />
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
        {tab("", "All")}
        {tab("open", "To fulfil", c("PENDING") + c("CONFIRMED") + c("PROCESSING"))}
        {ORDER_STATUSES.map((s) => tab(s, humanize(s), c(s)))}
      </div>
      <QueryFilters
        placeholder="Order number, name, phone, PIN or tracking no."
        selects={[
          { name: "payment", label: "Any payment status", options: Object.entries(PAYMENT_STATUS_LABEL).map(([v, l]) => [v, l]) },
          { name: "method", label: "Any method", options: [["COD", "Cash on Delivery"], ["UPI", "UPI"], ["CARD", "Card"], ["NETBANKING", "Net banking"], ["ONLINE", "Online"]] },
        ]}
        dates
      />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        {orders.length ? (
          <Table>
            <thead>
              <tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Payment</th><th>Status</th><th className="text-right">Total</th></tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <NextLink href={`/admin/orders/${o.id}`} className="font-medium hover:text-champagne-deep">{o.orderNumber}</NextLink>
                    {o.isDemo && <span className="ml-1.5"><Badge>Demo</Badge></span>}
                  </td>
                  <td className="whitespace-nowrap text-ink-soft">{formatDate(o.placedAt, true)}</td>
                  <td><span className="block">{o.shipName}</span><span className="text-xs text-muted">{o.shipCity} · {o.shipPhone}</span></td>
                  <td className="tabular-nums">{o._count.items}</td>
                  <td><span className="block text-xs text-muted">{o.paymentMethod === "COD" ? "COD" : humanize(o.paymentMethod)}</span><StatusBadge status={o.paymentStatus} /></td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="text-right font-medium tabular-nums">{formatINR(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty title="No orders match" text="Try another filter or search." />
        )}
        <Pager page={page} total={total} pageSize={PAGE} href={qs} />
      </div>
    </>
  );
}
