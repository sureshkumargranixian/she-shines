import { db } from "@/lib/db";
import { SALE_STATUSES, abandonedCarts, categorySales, productSales, salesSeries, type Range } from "./analytics";

export const REPORT_TYPES = [
  ["sales", "Sales"],
  ["categories", "Categories"],
  ["products", "Products"],
  ["inventory", "Inventory"],
  ["abandoned", "Abandoned carts"],
  ["coupons", "Coupons"],
  ["gst", "GST summary"],
] as const;
export type ReportType = (typeof REPORT_TYPES)[number][0];
export type Unit = "day" | "week" | "month" | "year";

export type Report = { columns: { key: string; label: string; money?: boolean; num?: boolean }[]; rows: Record<string, string | number>[] };

export async function buildReport(type: ReportType, range: Range, unit: Unit): Promise<Report> {
  switch (type) {
    case "sales": {
      const s = await salesSeries(range.from, range.to, unit);
      return {
        columns: [{ key: "period", label: unit === "week" ? "Week starting" : "Period" }, { key: "orders", label: "Orders", num: true }, { key: "revenue", label: "Revenue", money: true }, { key: "aov", label: "Avg. order", money: true }],
        rows: s.map((r) => ({ period: r.key, orders: r.orders, revenue: r.revenue, aov: r.orders ? Math.round(r.revenue / r.orders) : 0 })),
      };
    }
    case "categories": {
      const c = await categorySales(range.from, range.to);
      const total = c.reduce((a, r) => a + r.revenue, 0) || 1;
      return {
        columns: [{ key: "category", label: "Category" }, { key: "units", label: "Items sold", num: true }, { key: "revenue", label: "Revenue", money: true }, { key: "share", label: "Share" }],
        rows: c.map((r) => ({ category: r.name, units: r.units, revenue: r.revenue, share: `${((r.revenue / total) * 100).toFixed(1)}%` })),
      };
    }
    case "products": {
      const p = await productSales(range.from, range.to, 200);
      return {
        columns: [{ key: "product", label: "Product" }, { key: "sku", label: "SKU" }, { key: "units", label: "Units", num: true }, { key: "revenue", label: "Revenue", money: true }, { key: "views", label: "Views (all time)", num: true }, { key: "stock", label: "Stock", num: true }],
        rows: p.map((r) => ({ product: r.product!.name, sku: r.product!.sku, units: r.units, revenue: r.revenue, views: r.product!.viewCount, stock: r.product!.stock })),
      };
    }
    case "inventory": {
      const items = await db.product.findMany({
        where: { status: { not: "ARCHIVED" } },
        orderBy: [{ stock: "asc" }],
        select: { name: true, sku: true, stock: true, lowStockAt: true, price: true, status: true, soldCount: true, category: { select: { name: true, parent: { select: { name: true } } } } },
      });
      return {
        columns: [{ key: "product", label: "Product" }, { key: "sku", label: "SKU" }, { key: "category", label: "Category" }, { key: "status", label: "Status" }, { key: "stock", label: "Stock", num: true }, { key: "value", label: "Stock value", money: true }, { key: "sold", label: "Sold (all time)", num: true }, { key: "flag", label: "Alert" }],
        rows: items.map((p) => ({
          product: p.name, sku: p.sku, category: p.category.parent?.name || p.category.name, status: p.status, stock: p.stock, value: p.stock * p.price, sold: p.soldCount,
          flag: p.stock === 0 ? "Out of stock" : p.stock <= p.lowStockAt ? "Low" : "",
        })),
      };
    }
    case "abandoned": {
      const carts = await abandonedCarts(2, 200);
      return {
        columns: [{ key: "customer", label: "Shopper" }, { key: "phone", label: "Phone" }, { key: "items", label: "Items", num: true }, { key: "value", label: "Cart value", money: true }, { key: "updated", label: "Last activity" }],
        rows: carts
          .filter((c) => c.updatedAt >= range.from && c.updatedAt < range.to)
          .map((c) => ({
            customer: c.customer?.name || (c.customer ? "Signed-in shopper" : "Guest"),
            phone: c.customer?.phone || "—",
            items: c.items.reduce((s, i) => s + i.quantity, 0),
            value: c.items.reduce((s, i) => s + (i.variant?.price ?? i.product.price) * i.quantity, 0),
            updated: c.updatedAt.toISOString().slice(0, 16).replace("T", " "),
          })),
      };
    }
    case "coupons": {
      const used = await db.order.groupBy({
        by: ["couponCode"],
        where: { couponCode: { not: null }, placedAt: { gte: range.from, lt: range.to }, status: { notIn: ["CANCELLED", "PENDING"] } },
        _count: true,
        _sum: { discount: true, total: true },
      });
      return {
        columns: [{ key: "code", label: "Coupon" }, { key: "orders", label: "Orders", num: true }, { key: "discount", label: "Discount given", money: true }, { key: "revenue", label: "Order revenue", money: true }],
        rows: used.map((u) => ({ code: u.couponCode!, orders: u._count, discount: u._sum.discount || 0, revenue: u._sum.total || 0 })).sort((a, b) => b.orders - a.orders),
      };
    }
    case "gst": {
      // Output GST on confirmed sales, by rate and supply type — the numbers for GSTR-1 / GSTR-3B.
      const orders = await db.order.findMany({
        where: { placedAt: { gte: range.from, lt: range.to }, status: { in: [...SALE_STATUSES] } },
        select: { interState: true, shippingFee: true, codFee: true, chargesGstPaise: true, items: { select: { gstRate: true, taxablePaise: true, gstPaise: true } } },
      });
      const acc = new Map<string, { rate: number; inter: boolean; orders: Set<number>; taxable: number; gst: number }>();
      const add = (rate: number, inter: boolean, taxable: number, gst: number, idx: number) => {
        const k = `${rate}|${inter}`;
        const a = acc.get(k) || { rate, inter, orders: new Set<number>(), taxable: 0, gst: 0 };
        a.taxable += taxable;
        a.gst += gst;
        a.orders.add(idx);
        acc.set(k, a);
      };
      orders.forEach((o, idx) => {
        for (const it of o.items) add(it.gstRate, o.interState, it.taxablePaise, it.gstPaise, idx);
        const charges = (o.shippingFee + o.codFee) * 100;
        if (charges > 0) {
          const taxable = charges - o.chargesGstPaise;
          add(taxable > 0 ? Math.round((o.chargesGstPaise / taxable) * 1000) / 10 : 0, o.interState, taxable, o.chargesGstPaise, idx);
        }
      });
      const r2 = (p: number) => Math.round(p) / 100;
      return {
        columns: [
          { key: "rate", label: "GST rate" }, { key: "supply", label: "Supply" }, { key: "orders", label: "Orders", num: true },
          { key: "taxable", label: "Taxable value (₹)", num: true }, { key: "cgst", label: "CGST (₹)", num: true }, { key: "sgst", label: "SGST (₹)", num: true }, { key: "igst", label: "IGST (₹)", num: true }, { key: "gst", label: "Total GST (₹)", num: true },
        ],
        rows: [...acc.values()]
          .sort((a, b) => a.rate - b.rate || Number(a.inter) - Number(b.inter))
          .map((a) => ({
            rate: `${a.rate}%`,
            supply: a.inter ? "Inter-state (IGST)" : "Intra-state (CGST + SGST)",
            orders: a.orders.size,
            taxable: r2(a.taxable),
            cgst: a.inter ? 0 : r2(Math.floor(a.gst / 2)),
            sgst: a.inter ? 0 : r2(a.gst - Math.floor(a.gst / 2)),
            igst: a.inter ? r2(a.gst) : 0,
            gst: r2(a.gst),
          })),
      };
    }
  }
}
