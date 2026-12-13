import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/** Orders that count as sales: placed and not cancelled / returned / refunded / awaiting payment. */
export const SALE_STATUSES = ["CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
const saleWhere = (from: Date, to: Date): Prisma.OrderWhereInput => ({ status: { in: [...SALE_STATUSES] }, placedAt: { gte: from, lt: to } });

const IST_OFFSET = 330 * 60_000;
/** Start of the given day in India time, as a UTC Date. */
export function istDayStart(d = new Date()) {
  const ist = new Date(d.getTime() + IST_OFFSET);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET);
}
export function istKey(d: Date, unit: "day" | "week" | "month" | "year") {
  const ist = new Date(d.getTime() + IST_OFFSET);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  if (unit === "year") return String(y);
  if (unit === "month") return `${y}-${m}`;
  if (unit === "week") {
    const day = (ist.getUTCDay() + 6) % 7; // Monday-based
    const mon = new Date(ist.getTime() - day * 86_400_000);
    return mon.toISOString().slice(0, 10);
  }
  return ist.toISOString().slice(0, 10);
}

export type Range = { from: Date; to: Date; label: string; key: string };
export function parseRange(sp: { range?: string; from?: string; to?: string }): Range {
  const today = istDayStart();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  if (sp.from && sp.to && !Number.isNaN(Date.parse(sp.from)) && !Number.isNaN(Date.parse(sp.to))) {
    const from = istDayStart(new Date(sp.from + "T12:00:00+05:30"));
    const to = new Date(istDayStart(new Date(sp.to + "T12:00:00+05:30")).getTime() + 86_400_000);
    if (from < to) return { from, to, label: `${sp.from} to ${sp.to}`, key: "custom" };
  }
  const presets: Record<string, [number, string]> = { today: [1, "Today"], "7d": [7, "Last 7 days"], "30d": [30, "Last 30 days"], "90d": [90, "Last 90 days"], "365d": [365, "Last 12 months"] };
  const key = sp.range && presets[sp.range] ? sp.range : "30d";
  const [days, label] = presets[key];
  return { from: new Date(tomorrow.getTime() - days * 86_400_000), to: tomorrow, label, key };
}

export async function salesSummary(from: Date, to: Date) {
  const [agg, all, cancelled, customers] = await Promise.all([
    db.order.aggregate({ where: saleWhere(from, to), _sum: { total: true }, _count: true }),
    db.order.count({ where: { placedAt: { gte: from, lt: to } } }),
    db.order.count({ where: { placedAt: { gte: from, lt: to }, status: "CANCELLED" } }),
    db.customer.count({ where: { createdAt: { gte: from, lt: to } } }),
  ]);
  const revenue = agg._sum.total || 0;
  const orders = agg._count;
  return { revenue, orders, allOrders: all, cancelled, aov: orders ? Math.round(revenue / orders) : 0, newCustomers: customers, cancellationRate: all ? cancelled / all : 0 };
}

export async function salesSeries(from: Date, to: Date, unit: "day" | "week" | "month" | "year") {
  const rows = await db.order.findMany({ where: saleWhere(from, to), select: { placedAt: true, total: true } });
  const map = new Map<string, { revenue: number; orders: number }>();
  // pre-fill buckets so gaps show as zero
  for (let t = from.getTime(); t < to.getTime(); t += 86_400_000) {
    const k = istKey(new Date(t), unit);
    if (!map.has(k)) map.set(k, { revenue: 0, orders: 0 });
  }
  for (const r of rows) {
    const k = istKey(r.placedAt, unit);
    const b = map.get(k) || { revenue: 0, orders: 0 };
    b.revenue += r.total;
    b.orders += 1;
    map.set(k, b);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({ key, ...v }));
}

export async function categorySales(from: Date, to: Date) {
  const items = await db.orderItem.findMany({
    where: { order: saleWhere(from, to) },
    select: { total: true, quantity: true, product: { select: { category: { select: { name: true, parent: { select: { name: true } } } } } }, categoryName: true },
  });
  const map = new Map<string, { revenue: number; units: number }>();
  for (const i of items) {
    const name = i.product?.category.parent?.name || i.product?.category.name || i.categoryName || "Other";
    const b = map.get(name) || { revenue: 0, units: 0 };
    b.revenue += i.total;
    b.units += i.quantity;
    map.set(name, b);
  }
  return [...map.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue);
}

export async function productSales(from: Date, to: Date, take = 10) {
  const grouped = await db.orderItem.groupBy({
    by: ["productId"],
    where: { order: saleWhere(from, to), productId: { not: null } },
    _sum: { total: true, quantity: true },
    orderBy: { _sum: { total: "desc" } },
    take,
  });
  const products = await db.product.findMany({
    where: { id: { in: grouped.map((g) => g.productId!) } },
    select: { id: true, name: true, sku: true, stock: true, viewCount: true, images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  return grouped
    .map((g) => ({ product: byId.get(g.productId!), revenue: g._sum.total || 0, units: g._sum.quantity || 0 }))
    .filter((r) => r.product);
}

export async function repeatCustomerRate(from: Date, to: Date) {
  const buyers = await db.order.groupBy({ by: ["customerId"], where: saleWhere(from, to), _count: true });
  if (!buyers.length) return { buyers: 0, repeat: 0, rate: 0 };
  const repeatCount = await db.order.groupBy({
    by: ["customerId"],
    where: { customerId: { in: buyers.map((b) => b.customerId) }, status: { in: [...SALE_STATUSES] } },
    _count: true,
    having: { customerId: { _count: { gt: 1 } } },
  });
  return { buyers: buyers.length, repeat: repeatCount.length, rate: repeatCount.length / buyers.length };
}

/** Conversion proxy: orders ÷ product views is unavailable without analytics; use carts → orders. */
export async function cartConversion(from: Date, to: Date) {
  const [carts, orders] = await Promise.all([
    db.cart.count({ where: { createdAt: { gte: from, lt: to }, items: { some: {} } } }),
    db.order.count({ where: { placedAt: { gte: from, lt: to }, status: { notIn: ["PENDING"] } } }),
  ]);
  return { carts, orders, rate: carts ? Math.min(1, orders / carts) : 0 };
}

export async function abandonedCarts(olderThanHours = 2, take = 50) {
  const cutoff = new Date(Date.now() - olderThanHours * 3_600_000);
  return db.cart.findMany({
    where: { updatedAt: { lt: cutoff }, items: { some: { savedForLater: false } } },
    orderBy: { updatedAt: "desc" },
    take,
    select: {
      id: true,
      updatedAt: true,
      reminderSentAt: true,
      customer: { select: { id: true, name: true, phone: true } },
      items: { where: { savedForLater: false }, select: { quantity: true, product: { select: { name: true, price: true } }, variant: { select: { price: true } } } },
    },
  });
}

export function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}
