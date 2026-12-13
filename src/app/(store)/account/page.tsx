import type { Metadata } from "next";
import Link from "next/link";
import { Package } from "lucide-react";
import { db } from "@/lib/db";
import { requireCustomerPage } from "@/lib/account";
import { ProfileForm } from "@/components/store/ProfileForm";
import { ORDER_STATUS_LABEL, formatDate, formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "My account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Account() {
  const c = await requireCustomerPage("/account");
  const recent = await db.order.findMany({ where: { customerId: c.id }, orderBy: { placedAt: "desc" }, take: 3 });
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl">Hello{c.name ? `, ${c.name.split(" ")[0]}` : ""}</h1>
      <div className="rounded-[22px] border border-line p-5 sm:p-6">
        <h2 className="mb-4 font-medium">Profile</h2>
        <ProfileForm name={c.name || ""} email={c.email || ""} phone={c.phone} />
      </div>
      <div className="rounded-[22px] border border-line p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Recent orders</h2>
          <Link href="/account/orders" className="text-sm text-champagne-deep underline">View all</Link>
        </div>
        {recent.length ? (
          <ul className="divide-y divide-line">
            {recent.map((o) => (
              <li key={o.id}>
                <Link href={`/account/orders/${o.orderNumber}`} className="flex items-center gap-3 py-3 hover:text-champagne-deep">
                  <Package className="size-5 text-muted" />
                  <span className="flex-1 text-sm">{o.orderNumber} · {formatDate(o.placedAt)}</span>
                  <span className="text-sm text-ink-soft">{ORDER_STATUS_LABEL[o.status]}</span>
                  <span className="w-20 text-right text-sm font-medium">{formatINR(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">No orders yet. <Link href="/products" className="text-champagne-deep underline">Start shopping</Link></p>
        )}
      </div>
    </div>
  );
}
