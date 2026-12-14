import Papa from "papaparse";
import { handler } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { orderWhere } from "@/lib/admin/order-filters";
import { csvSafe } from "@/lib/admin/csv";

export const GET = handler(async (req: Request) => {
  const admin = await requireAdminApi("orders");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const orders = await db.order.findMany({ where: orderWhere(sp), orderBy: { placedAt: "desc" }, take: 20000, include: { items: { select: { quantity: true } } } });
  const rows = orders.map((o) => ({
    order: o.orderNumber, invoice: o.invoiceNumber || "", invoiceDate: o.invoiceDate ? o.invoiceDate.toISOString().slice(0, 10) : "", placedAt: o.placedAt.toISOString(), status: o.status, payment: o.paymentStatus, method: o.paymentMethod,
    customer: o.shipName, phone: o.shipPhone, city: o.shipCity, pincode: o.shipPincode, items: o.items.reduce((s, i) => s + i.quantity, 0),
    billName: o.billName || o.shipName, billState: o.billState || o.shipState, billPincode: o.billPincode || o.shipPincode, customerGstin: o.billGstin || "", businessName: o.billBusinessName || "",
    subtotal: o.subtotal, discount: o.discount, coupon: o.couponCode || "", shipping: o.shippingFee, codFee: o.codFee, total: o.total,
    courier: o.courier || "", tracking: o.trackingNumber || "", demo: o.isDemo ? "yes" : "",
  }));
  await audit(admin.id, "export", "order", undefined, `${rows.length} rows`);
  const csv = Papa.unparse(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, csvSafe(v)]))));
  return new Response("﻿" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="sheshines-orders-${new Date().toISOString().slice(0, 10)}.csv"` } });
});
