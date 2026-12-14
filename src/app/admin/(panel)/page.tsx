import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { Suspense } from "react";
import { AlertTriangle } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/admin";
import { can } from "@/lib/admin/permissions";
import { db } from "@/lib/db";
import { cancelUnpaidOrders } from "@/lib/orders";
import { categorySales, istDayStart, parseRange, productSales, salesSeries, salesSummary, pct } from "@/lib/admin/analytics";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge, Panel, StatusBadge, Table } from "@/components/admin/ui";
import { BarList, ColumnChart } from "@/components/admin/charts";
import { RangePicker } from "@/components/admin/RangePicker";

export const metadata = { title: "Dashboard" };

function Stat({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const body = (
    <div className="h-full rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft transition hover:shadow-lift sm:p-5">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight sm:text-[1.7rem]">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
  return href ? <NextLink href={href} className="block">{body}</NextLink> : body;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const admin = await requireAdminPage("dashboard");
  const sp = await searchParams;
  const range = parseRange(sp);
  const showSales = can(admin.role, "orders") || can(admin.role, "reports");
  await cancelUnpaidOrders({ olderThanMinutes: 30 }).catch(() => {});

  const today = istDayStart();
  const monthStart = new Date(Date.UTC(new Date(today.getTime() + 330 * 60_000).getUTCFullYear(), new Date(today.getTime() + 330 * 60_000).getUTCMonth(), 1) - 330 * 60_000);
  const far = new Date(0);
  const now = new Date(Date.now() + 60_000);

  const [todayS, monthS, allS, rangeS, statusCounts, customers, series, cats, top, lowStock, recent, bestEver] = await Promise.all([
    salesSummary(today, now),
    salesSummary(monthStart, now),
    salesSummary(far, now),
    salesSummary(range.from, range.to),
    db.order.groupBy({ by: ["status"], _count: true }),
    db.customer.count(),
    salesSeries(range.from, range.to, range.key === "365d" ? "month" : (range.to.getTime() - range.from.getTime()) / 86_400_000 > 95 ? "week" : "day"),
    categorySales(range.from, range.to),
    productSales(range.from, range.to, 6),
    db.product.findMany({
      where: { status: "ACTIVE", OR: [{ stock: { lte: 5 }, variants: { none: {} } }, { variants: { some: { active: true, stock: { lte: 3 } } } }] },
      take: 8,
      orderBy: { stock: "asc" },
      select: { id: true, name: true, sku: true, stock: true, lowStockAt: true, variants: { where: { active: true, stock: { lte: 3 } }, select: { size: true, shade: true, color: true, stock: true } } },
    }),
    db.order.findMany({ orderBy: { placedAt: "desc" }, take: 8, select: { id: true, orderNumber: true, total: true, status: true, placedAt: true, shipName: true, paymentMethod: true, isDemo: true } }),
    db.product.findMany({ where: { status: "ACTIVE" }, orderBy: { soldCount: "desc" }, take: 5, select: { id: true, name: true, soldCount: true } }),
  ]);
  const count = (s: string) => statusCounts.find((c) => c.status === s)?._count || 0;
  const pending = count("PENDING") + count("CONFIRMED") + count("PROCESSING");
  const unit = range.key === "365d" ? "month" : (range.to.getTime() - range.from.getTime()) / 86_400_000 > 95 ? "week" : "day";
  const chart = series.map((s) => ({
    key: s.key,
    label: unit === "month" ? new Date(s.key + "-01").toLocaleDateString("en-IN", { month: "short", year: "2-digit" }) : new Date(s.key).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    value: s.revenue,
    detail: `${s.orders} order${s.orders === 1 ? "" : "s"}`,
  }));
  const hasDemo = recent.some((r) => r.isDemo);

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-[1.9rem] leading-tight">Hello, {admin.name.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-ink-soft">Here’s how SHE SHINES is doing. Figures count confirmed orders, excluding cancelled and returned ones.</p>
        </div>
        {showSales && <RangePicker current={range.key} />}
      </div>
      {sp.denied && (
        <p className="mb-5 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="size-4" /> Your role doesn’t have access to that section. Ask the store owner if you need it.
        </p>
      )}
      {hasDemo && <p className="mb-5 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-soft">Includes sample (demo) orders created for testing. Delete them before launch with <code className="rounded bg-mist px-1">npm run db:clear-demo</code>.</p>}

      {showSales ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat label="Today’s revenue" value={formatINR(todayS.revenue)} note={`${todayS.orders} orders today`} />
            <Stat label="This month" value={formatINR(monthS.revenue)} note={`${monthS.orders} orders`} />
            <Stat label="Total revenue" value={formatINR(allS.revenue)} note={`${allS.orders} orders all time`} />
            <Stat label={range.label} value={formatINR(rangeS.revenue)} note={`Avg. order ${formatINR(rangeS.aov)}`} />
            <Stat label="Pending orders" value={String(pending)} note="Awaiting packing or payment" href="/admin/orders?status=open" />
            <Stat label="Delivered" value={String(count("DELIVERED"))} href="/admin/orders?status=DELIVERED" />
            <Stat label="Cancelled" value={String(count("CANCELLED"))} note={`${pct(rangeS.cancellationRate)} in ${range.label.toLowerCase()}`} href="/admin/orders?status=CANCELLED" />
            <Stat label="Customers" value={String(customers)} note={`${rangeS.newCustomers} new in ${range.label.toLowerCase()}`} href="/admin/customers" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3 [&>*]:min-w-0">
            <Panel title={`Revenue · ${range.label}`} className="xl:col-span-2" action={<NextLink href="/admin/reports" className="text-sm text-champagne-deep hover:underline">Reports</NextLink>}>
              <Suspense>
                <ColumnChart height={300} data={chart} title={`Revenue by ${unit}, ${range.label}`} />
              </Suspense>
            </Panel>
            <Panel title="Sales by category">
              <BarList data={cats.map((c) => ({ name: c.name, value: c.revenue, detail: `${c.units} items sold` }))} />
            </Panel>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3 [&>*]:min-w-0">
            <Panel title="Recent orders" className="xl:col-span-2" bodyClass="p-0" action={<NextLink href="/admin/orders" className="text-sm text-champagne-deep hover:underline">All orders</NextLink>}>
              <Table>
                <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td><NextLink href={`/admin/orders/${o.id}`} className="font-medium hover:text-champagne-deep">{o.orderNumber}</NextLink>{o.isDemo && <span className="ml-1.5"><Badge>Demo</Badge></span>}</td>
                      <td>{o.shipName}</td>
                      <td className="whitespace-nowrap text-ink-soft">{formatDate(o.placedAt, true)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="text-right tabular-nums">{formatINR(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Panel>
            <Panel title={`Top products · ${range.label}`}>
              <ul className="space-y-3">
                {top.map((t) => (
                  <li key={t.product!.id} className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={withBase(t.product!.images[0]?.url || "/icon.svg")} alt="" className="size-11 rounded-xl object-cover ring-1 ring-line" />
                    <div className="min-w-0 flex-1">
                      <NextLink href={`/admin/products/${t.product!.id}`} className="block truncate text-sm font-medium hover:text-champagne-deep">{t.product!.name}</NextLink>
                      <p className="text-xs text-muted">{t.units} sold</p>
                    </div>
                    <span className="text-sm tabular-nums">{formatINR(t.revenue)}</span>
                  </li>
                ))}
                {!top.length && <li className="py-4 text-center text-sm text-muted">No sales in this period yet.</li>}
              </ul>
            </Panel>
          </div>
        </>
      ) : (
        <Panel title="Quick links">
          <div className="flex flex-wrap gap-2">
            <NextLink className="btn-outline btn-sm" href="/admin/products">Products</NextLink>
            <NextLink className="btn-outline btn-sm" href="/admin/home-builder">Home page builder</NextLink>
            <NextLink className="btn-outline btn-sm" href="/admin/r/banners">Banners</NextLink>
          </div>
        </Panel>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Low stock" action={<NextLink href="/admin/inventory?filter=low" className="text-sm text-champagne-deep hover:underline">Inventory</NextLink>}>
          <ul className="divide-y divide-line">
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <NextLink href={`/admin/products/${p.id}`} className="block truncate font-medium hover:text-champagne-deep">{p.name}</NextLink>
                  <p className="text-xs text-muted">
                    {p.sku}
                    {p.variants.length > 0 && ` · ${p.variants.map((v) => `${v.size || v.shade || v.color}: ${v.stock}`).join(", ")}`}
                  </p>
                </div>
                {p.variants.length === 0 && <Badge tone={p.stock === 0 ? "red" : "amber"}>{p.stock === 0 ? "Out of stock" : `${p.stock} left`}</Badge>}
                {p.variants.length > 0 && <Badge tone="amber">Some sizes low</Badge>}
              </li>
            ))}
            {!lowStock.length && <li className="py-4 text-center text-sm text-muted">Everything is well stocked.</li>}
          </ul>
        </Panel>
        <Panel title="Best sellers (all time)">
          <BarList format="number" data={bestEver.map((b) => ({ name: b.name, value: b.soldCount }))} />
        </Panel>
      </div>
    </>
  );
}
