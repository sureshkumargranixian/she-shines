import NextLink from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatDate, formatINR } from "@/lib/utils";
import { Empty, PageHeader, Pager, StatusBadge, Table } from "@/components/admin/ui";
import { QueryFilters } from "@/components/admin/QueryFilters";
import { SALE_STATUSES } from "@/lib/admin/analytics";

export const metadata = { title: "Customers" };
const PAGE = 30;

export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdminPage("customers");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.CustomerWhereInput = {};
  if (sp.q) where.OR = [{ name: { contains: sp.q, mode: "insensitive" } }, { phone: { contains: sp.q.replace(/\D/g, "") || sp.q } }, { email: { contains: sp.q, mode: "insensitive" } }, { city: { contains: sp.q, mode: "insensitive" } }];
  if (sp.status === "ACTIVE" || sp.status === "BLOCKED") where.status = sp.status;
  const [customers, total] = await Promise.all([
    db.customer.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE }),
    db.customer.count({ where }),
  ]);
  const stats = await db.order.groupBy({
    by: ["customerId"],
    where: { customerId: { in: customers.map((c) => c.id) }, status: { in: [...SALE_STATUSES] } },
    _sum: { total: true },
    _count: true,
    _max: { placedAt: true },
  });
  const byId = new Map(stats.map((s) => [s.customerId, s]));
  const qs = (p: number) => `/admin/customers?${new URLSearchParams({ ...sp, page: String(p) })}`;
  return (
    <>
      <PageHeader title="Customers" description="Everyone who has signed in with their mobile number. Totals count confirmed orders only." />
      <QueryFilters placeholder="Name, phone, email or city" selects={[{ name: "status", label: "Any status", options: [["ACTIVE", "Active"], ["BLOCKED", "Blocked"]] }]} />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        {customers.length ? (
          <Table>
            <thead><tr><th>Customer</th><th>Phone</th><th>Registered</th><th className="text-right">Orders</th><th className="text-right">Total spent</th><th>Last order</th><th>Status</th></tr></thead>
            <tbody>
              {customers.map((c) => {
                const s = byId.get(c.id);
                return (
                  <tr key={c.id}>
                    <td><NextLink href={`/admin/customers/${c.id}`} className="font-medium hover:text-champagne-deep">{c.name || "Unnamed"}</NextLink>{c.city && <span className="block text-xs text-muted">{c.city}</span>}</td>
                    <td className="tabular-nums">{c.phone}</td>
                    <td className="text-ink-soft">{formatDate(c.createdAt)}</td>
                    <td className="text-right tabular-nums">{s?._count || 0}</td>
                    <td className="text-right tabular-nums">{formatINR(s?._sum.total || 0)}</td>
                    <td className="text-ink-soft">{s?._max.placedAt ? formatDate(s._max.placedAt) : "—"}</td>
                    <td><StatusBadge status={c.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty title="No customers found" />
        )}
        <Pager page={page} total={total} pageSize={PAGE} href={qs} />
      </div>
    </>
  );
}
