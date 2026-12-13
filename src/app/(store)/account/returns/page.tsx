import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireCustomerPage } from "@/lib/account";
import { formatDate, formatINR } from "@/lib/utils";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Returns & refunds", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Returns() {
  const c = await requireCustomerPage("/account/returns");
  const [returns, s] = await Promise.all([db.returnRequest.findMany({ where: { customerId: c.id }, include: { order: true }, orderBy: { createdAt: "desc" } }), getSettings()]);
  return (
    <div>
      <h1 className="font-display text-3xl sm:text-4xl">Returns & refunds</h1>
      <p className="mt-2 text-ink-soft">Request a return within {s.returns.returnWindowDays} days of delivery from the order page.</p>
      <ul className="mt-5 space-y-3">
        {returns.map((r) => (
          <li key={r.id} className="rounded-[22px] border border-line p-4 text-sm">
            <Link href={`/account/orders/${r.order.orderNumber}`} className="font-medium hover:text-champagne-deep">{r.order.orderNumber}</Link>
            <p className="text-ink-soft">{formatDate(r.createdAt)} · {r.reason}</p>
            <p className="mt-1">Status: <b>{r.status.replace("_", " ").toLowerCase()}</b>{r.refundAmount ? ` · Refund ${formatINR(r.refundAmount)}` : ""}</p>
            {r.adminNote && <p className="mt-1 text-ink-soft">Note: {r.adminNote}</p>}
          </li>
        ))}
        {!returns.length && <li className="text-ink-soft">No return requests.</li>}
      </ul>
    </div>
  );
}
