import NextLink from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { razorpayConfigured } from "@/lib/env";
import { formatDate, formatINR, PAYMENT_STATUS_LABEL } from "@/lib/utils";
import { Empty, PageHeader, Pager, StatusBadge, Table } from "@/components/admin/ui";
import { QueryFilters } from "@/components/admin/QueryFilters";

export const metadata = { title: "Payments" };
const PAGE = 40;

export default async function Payments({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdminPage("orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.PaymentWhereInput = {};
  if (sp.status && sp.status in PAYMENT_STATUS_LABEL) where.status = sp.status as "PAID";
  if (sp.provider === "razorpay" || sp.provider === "cod") where.provider = sp.provider;
  if (sp.q) where.OR = [{ providerPaymentId: { contains: sp.q } }, { providerOrderId: { contains: sp.q } }, { order: { orderNumber: { contains: sp.q, mode: "insensitive" } } }];
  const [rows, total, sums] = await Promise.all([
    db.payment.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { order: { select: { id: true, orderNumber: true, shipName: true } } } }),
    db.payment.count({ where }),
    db.payment.groupBy({ by: ["provider", "status"], _sum: { amount: true, refundedAmount: true }, _count: true }),
  ]);
  const sum = (provider: string, statuses: string[]) => sums.filter((s) => s.provider === provider && statuses.includes(s.status)).reduce((a, s) => a + (s._sum.amount || 0), 0);
  const refunds = sums.reduce((a, s) => a + (s._sum.refundedAmount || 0), 0);
  const qs = (p: number) => `/admin/payments?${new URLSearchParams({ ...sp, page: String(p) })}`;
  return (
    <>
      <PageHeader title="Payments" description="Every payment attempt. Online payments are confirmed only after the server verifies Razorpay’s signature or webhook." />
      {!razorpayConfigured() && (
        <p className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Online payments are off because Razorpay keys aren’t set on the server. Customers can still order with Cash on Delivery. See <NextLink className="underline" href="/admin/settings/payments">Payment methods</NextLink>.
        </p>
      )}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Online received", formatINR(sum("razorpay", ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"]))], ["COD collected", formatINR(sum("cod", ["PAID"]))], ["COD to collect", formatINR(sum("cod", ["COD_PENDING"]))], ["Refunded", formatINR(refunds)]].map(([l, v]) => (
          <div key={l} className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft"><p className="text-sm text-ink-soft">{l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{v}</p></div>
        ))}
      </div>
      <QueryFilters
        placeholder="Order number or Razorpay ID"
        selects={[
          { name: "status", label: "Any status", options: Object.entries(PAYMENT_STATUS_LABEL) },
          { name: "provider", label: "Any provider", options: [["razorpay", "Razorpay"], ["cod", "Cash on Delivery"]] },
        ]}
      />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        {rows.length ? (
          <Table>
            <thead><tr><th>Date</th><th>Order</th><th>Provider</th><th>Reference</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap text-ink-soft">{formatDate(p.createdAt, true)}</td>
                  <td><NextLink href={`/admin/orders/${p.order.id}`} className="font-medium hover:text-champagne-deep">{p.order.orderNumber}</NextLink><span className="block text-xs text-muted">{p.order.shipName}</span></td>
                  <td>{p.provider === "cod" ? "Cash on Delivery" : "Razorpay"}{p.method && <span className="block text-xs text-muted">{p.method}</span>}</td>
                  <td className="text-xs text-muted">{p.providerPaymentId || p.providerOrderId || "—"}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td className="text-right tabular-nums">{formatINR(p.amount)}{p.refundedAmount > 0 && <span className="block text-xs text-danger">−{formatINR(p.refundedAmount)}</span>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty title="No payments yet" />
        )}
        <Pager page={page} total={total} pageSize={PAGE} href={qs} />
      </div>
    </>
  );
}
