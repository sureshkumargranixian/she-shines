import NextLink from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatDate, formatINR } from "@/lib/utils";
import { PageHeader, Panel, StatusBadge, Table } from "@/components/admin/ui";
import { CustomerStatusButton } from "@/components/admin/CustomerStatusButton";
import { SALE_STATUSES } from "@/lib/admin/analytics";

export const metadata = { title: "Customer" };

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("customers");
  const c = await db.customer.findUnique({
    where: { id: (await params).id },
    include: {
      addresses: true,
      orders: { orderBy: { placedAt: "desc" }, take: 50 },
      wishlist: { include: { product: { select: { id: true, name: true, price: true } } }, take: 20 },
      cart: { include: { items: { include: { product: { select: { name: true, price: true } } } } } },
      returns: { orderBy: { createdAt: "desc" }, take: 10, include: { order: { select: { orderNumber: true } } } },
    },
  });
  if (!c) notFound();
  const sales = c.orders.filter((o) => (SALE_STATUSES as readonly string[]).includes(o.status));
  const spent = sales.reduce((s, o) => s + o.total, 0);
  return (
    <>
      <PageHeader
        title={c.name || "Unnamed customer"}
        description={`${c.phone}${c.email ? ` · ${c.email}` : ""} · joined ${formatDate(c.createdAt)}${c.lastLoginAt ? ` · last sign-in ${formatDate(c.lastLoginAt, true)}` : ""}`}
        back={{ href: "/admin/customers", label: "Customers" }}
        actions={<><StatusBadge status={c.status} /><CustomerStatusButton id={c.id} status={c.status} /></>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Orders", String(sales.length)], ["Total spent", formatINR(spent)], ["Average order", formatINR(sales.length ? Math.round(spent / sales.length) : 0)], ["Wishlist items", String(c.wishlist.length)]].map(([l, v]) => (
          <div key={l} className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft"><p className="text-sm text-ink-soft">{l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{v}</p></div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Orders" bodyClass="p-0">
          <Table>
            <thead><tr><th>Order</th><th>Date</th><th>Status</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {c.orders.map((o) => (
                <tr key={o.id}>
                  <td><NextLink href={`/admin/orders/${o.id}`} className="font-medium hover:text-champagne-deep">{o.orderNumber}</NextLink></td>
                  <td className="text-ink-soft">{formatDate(o.placedAt, true)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="text-right tabular-nums">{formatINR(o.total)}</td>
                </tr>
              ))}
              {!c.orders.length && <tr><td colSpan={4} className="py-8 text-center text-muted">No orders yet</td></tr>}
            </tbody>
          </Table>
        </Panel>
        <aside className="space-y-6">
          <Panel title="Addresses">
            <ul className="space-y-3 text-sm">
              {c.addresses.map((a) => (
                <li key={a.id} className="rounded-xl bg-mist p-3 text-ink-soft">
                  <p className="font-medium text-ink">{a.label}{a.isDefault && " · default"}</p>
                  {a.fullName}, {a.house}, {a.street}, {a.area}, {a.city}, {a.district}, {a.state} – {a.pincode}
                </li>
              ))}
              {!c.addresses.length && <li className="text-muted">No saved addresses</li>}
            </ul>
          </Panel>
          <Panel title="Cart right now">
            <ul className="space-y-1.5 text-sm">
              {c.cart?.items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span className="truncate">{i.product.name}{i.savedForLater && " (saved)"}</span><span className="text-muted">×{i.quantity}</span></li>)}
              {!c.cart?.items.length && <li className="text-muted">Empty</li>}
            </ul>
          </Panel>
          <Panel title="Wishlist">
            <ul className="space-y-1.5 text-sm">
              {c.wishlist.map((w) => <li key={w.productId}><NextLink href={`/admin/products/${w.product.id}`} className="hover:text-champagne-deep">{w.product.name}</NextLink></li>)}
              {!c.wishlist.length && <li className="text-muted">Empty</li>}
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
