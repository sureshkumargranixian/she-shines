import type { Metadata } from "next";
import Image from "@/components/AppImage";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireCustomerPage } from "@/lib/account";
import { ORDER_STATUS_LABEL, cn, formatDate, formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Orders() {
  const c = await requireCustomerPage("/account/orders");
  const orders = await db.order.findMany({ where: { customerId: c.id }, orderBy: { placedAt: "desc" }, include: { items: { take: 4 } } });
  return (
    <div>
      <h1 className="mb-5 font-display text-3xl sm:text-4xl">My orders</h1>
      {!orders.length && <p className="text-ink-soft">You haven&apos;t placed any orders yet. <Link href="/products" className="text-champagne-deep underline">Explore the store</Link></p>}
      <ul className="space-y-3">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/account/orders/${o.orderNumber}`} className="flex flex-col gap-3 rounded-[22px] border border-line p-4 transition hover:border-ink/25 hover:shadow-soft sm:flex-row sm:items-center">
              <div className="flex -space-x-3">
                {o.items.map((i) => (
                  <span key={i.id} className="relative size-14 overflow-hidden rounded-xl border-2 border-white bg-mist">{i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-cover" />}</span>
                ))}
              </div>
              <div className="flex-1 text-sm">
                <p className="font-medium">{o.orderNumber}</p>
                <p className="text-muted">{formatDate(o.placedAt)} · {o.items.length} item{o.items.length === 1 ? "" : "s"}</p>
              </div>
              <span className={cn("w-fit rounded-full px-3 py-1 text-xs font-medium", ["CANCELLED", "RETURNED", "REFUNDED"].includes(o.status) ? "bg-blush text-rose" : o.status === "DELIVERED" ? "bg-success/10 text-success" : "bg-champagne-light text-champagne-deep")}>{ORDER_STATUS_LABEL[o.status]}</span>
              <span className="font-semibold sm:w-24 sm:text-right">{formatINR(o.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
