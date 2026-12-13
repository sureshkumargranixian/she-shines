import NextLink from "next/link";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatDate, formatINR } from "@/lib/utils";
import { Empty, PageHeader, StatusBadge, humanize } from "@/components/admin/ui";
import { ReturnActions } from "@/components/admin/ReturnActions";

export const metadata = { title: "Returns" };

export default async function Returns({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdminPage("orders");
  const { status } = await searchParams;
  const valid = ["REQUESTED", "APPROVED", "REJECTED", "PICKED_UP", "REFUNDED"];
  const rows = await db.returnRequest.findMany({
    where: status && valid.includes(status) ? { status: status as "REQUESTED" } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { order: { select: { id: true, orderNumber: true, total: true, status: true, paymentMethod: true, paymentStatus: true, shipName: true, shipPhone: true } } },
  });
  return (
    <>
      <PageHeader title="Returns & refunds" description="Approve or reject return requests, mark pickups, and refund. Refunding an online order sends the money back through Razorpay; COD refunds are recorded for you to pay back by UPI or bank transfer." />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        <NextLink href="/admin/returns" className={!status ? "chip chip-active" : "chip"}>All</NextLink>
        {valid.map((s) => <NextLink key={s} href={`/admin/returns?status=${s}`} className={status === s ? "chip chip-active" : "chip"}>{humanize(s)}</NextLink>)}
      </div>
      {rows.length ? (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={r.status} />
                  <NextLink href={`/admin/orders/${r.order.id}`} className="font-medium hover:text-champagne-deep">{r.order.orderNumber}</NextLink>
                  <span className="text-sm text-muted">· {formatDate(r.createdAt, true)}</span>
                </div>
                <p className="mt-2 text-sm"><b>{humanize(r.type)}</b> — {r.reason}</p>
                {r.details && <p className="mt-1 text-sm text-ink-soft">{r.details}</p>}
                <p className="mt-2 text-xs text-muted">{r.order.shipName} · {r.order.shipPhone} · order {formatINR(r.order.total)} · {r.order.paymentMethod === "COD" ? "COD" : "Online"} ({humanize(r.order.paymentStatus)}) · order status {humanize(r.order.status)}</p>
                {r.adminNote && <p className="mt-2 rounded-xl bg-mist px-3 py-2 text-xs">Note: {r.adminNote}</p>}
              </div>
              <ReturnActions id={r.id} status={r.status} total={r.refundAmount || r.order.total} note={r.adminNote || ""} />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft"><Empty title="No return requests" text="Requests customers send from their account appear here." /></div>
      )}
    </>
  );
}
