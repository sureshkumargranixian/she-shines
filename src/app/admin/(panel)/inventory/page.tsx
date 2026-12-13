import type { Prisma } from "@prisma/client";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { PageHeader, Pager } from "@/components/admin/ui";
import { InventoryTable } from "@/components/admin/InventoryTable";

export const metadata = { title: "Inventory" };
const PAGE = 40;

export default async function Inventory({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdminPage("catalog");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ProductWhereInput = { status: { not: "ARCHIVED" } };
  if (sp.q) where.OR = [{ name: { contains: sp.q, mode: "insensitive" } }, { sku: { contains: sp.q, mode: "insensitive" } }, { variants: { some: { sku: { contains: sp.q, mode: "insensitive" } } } }];
  if (sp.filter === "low") where.AND = [{ OR: [{ stock: { lte: 5 } }, { variants: { some: { active: true, stock: { lte: 3 } } } }] }];
  if (sp.filter === "out") where.AND = [{ OR: [{ stock: 0 }, { variants: { some: { active: true, stock: 0 } } }] }];
  const [rows, total, totals] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: [{ stock: "asc" }, { name: "asc" }],
      take: PAGE,
      skip: (page - 1) * PAGE,
      select: {
        id: true, name: true, sku: true, stock: true, lowStockAt: true, price: true, status: true,
        images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
        variants: { where: { NOT: { sku: { endsWith: "-RETIRED" } } }, orderBy: { sortOrder: "asc" }, select: { id: true, sku: true, size: true, shade: true, color: true, stock: true, active: true } },
      },
    }),
    db.product.count({ where }),
    db.product.aggregate({ where: { status: "ACTIVE" }, _sum: { stock: true }, _count: true }),
  ]);
  const value = await db.$queryRaw<{ v: bigint }[]>`select coalesce(sum(stock * price),0)::bigint as v from "Product" where status = 'ACTIVE'`;
  const outCount = await db.product.count({ where: { status: "ACTIVE", stock: 0 } });
  const qs = (p: number) => `/admin/inventory?${new URLSearchParams({ ...sp, page: String(p) })}`;
  return (
    <>
      <PageHeader title="Inventory" description="Update stock for products and each size or shade. Changes save together when you press Save stock." />
      <div className="mb-5 grid grid-cols-3 gap-3">
        {[
          ["Units in stock", (totals._sum.stock || 0).toLocaleString("en-IN")],
          ["Stock value (at selling price)", `₹${Number(value[0]?.v || 0).toLocaleString("en-IN")}`],
          ["Active products out of stock", String(outCount)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft">
            <p className="text-xs text-ink-soft sm:text-sm">{l}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums sm:text-2xl">{v}</p>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        <InventoryTable rows={JSON.parse(JSON.stringify(rows))} filter={sp.filter || ""} q={sp.q || ""} />
        <Pager page={page} total={total} pageSize={PAGE} href={qs} />
      </div>
    </>
  );
}
