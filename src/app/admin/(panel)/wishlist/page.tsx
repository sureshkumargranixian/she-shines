import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/utils";
import { Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { BarList } from "@/components/admin/charts";

export const metadata = { title: "Wishlist analytics" };

export default async function WishlistAnalytics() {
  await requireAdminPage("marketing");
  const [grouped, total, shoppers, recent] = await Promise.all([
    db.wishlistItem.groupBy({ by: ["productId"], _count: true, orderBy: { _count: { productId: "desc" } }, take: 25 }),
    db.wishlistItem.count(),
    db.wishlistItem.groupBy({ by: ["customerId"] }).then((r) => r.length),
    db.wishlistItem.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } }),
  ]);
  const products = await db.product.findMany({
    where: { id: { in: grouped.map((g) => g.productId) } },
    select: { id: true, name: true, price: true, stock: true, soldCount: true, category: { select: { name: true, parent: { select: { name: true } } } }, images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = grouped.map((g) => ({ p: byId.get(g.productId)!, saves: g._count })).filter((r) => r.p);
  const catMap = new Map<string, number>();
  for (const r of rows) {
    const n = r.p.category.parent?.name || r.p.category.name;
    catMap.set(n, (catMap.get(n) || 0) + r.saves);
  }
  return (
    <>
      <PageHeader title="Wishlist analytics" description="What shoppers save for later — good candidates for offers, restocking and homepage placement. Counts signed-in shoppers only." />
      <div className="mb-6 grid grid-cols-3 gap-3">
        {[["Saved items", total], ["Shoppers with a wishlist", shoppers], ["Saved in last 30 days", recent]].map(([l, v]) => (
          <div key={l} className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft"><p className="text-xs text-ink-soft sm:text-sm">{l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{v}</p></div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Most wished-for products" bodyClass="p-0">
          {rows.length ? (
            <Table>
              <thead><tr><th>Product</th><th className="text-right">Saves</th><th className="text-right">Sold</th><th className="text-right">Stock</th><th className="text-right">Price</th></tr></thead>
              <tbody>
                {rows.map(({ p, saves }) => (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={withBase(p.images[0]?.url || "/icon.svg")} alt="" className="size-10 rounded-lg object-cover" />
                        <NextLink href={`/admin/products/${p.id}`} className="font-medium hover:text-champagne-deep">{p.name}</NextLink>
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{saves}</td>
                    <td className="text-right tabular-nums">{p.soldCount}</td>
                    <td className={`text-right tabular-nums ${p.stock === 0 ? "text-danger" : ""}`}>{p.stock}</td>
                    <td className="text-right tabular-nums">{formatINR(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty title="No wishlist activity yet" text="When signed-in shoppers tap the heart on a product, it shows up here." />
          )}
        </Panel>
        <Panel title="Saves by category">
          <BarList format="number" data={[...catMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)} />
        </Panel>
      </div>
    </>
  );
}
