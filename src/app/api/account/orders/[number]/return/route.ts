import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { notifyAdmin } from "@/lib/messaging";

export const POST = handler(async (req: Request, ctx: { params: Promise<{ number: string }> }) => {
  const c = await requireCustomer();
  const { number } = await ctx.params;
  const { reason, details } = z.object({ reason: z.string().min(2).max(120), details: z.string().max(500).optional() }).parse(await readJson(req));
  const order = await db.order.findFirst({ where: { orderNumber: number, customerId: c.id }, include: { history: true, returns: true } });
  if (!order) return fail(404, "Order not found");
  const s = await getSettings();
  const delivered = order.history.find((h) => h.status === "DELIVERED")?.createdAt;
  if (order.status !== "DELIVERED" || !delivered) return fail(400, "Returns can be requested after delivery");
  if (Date.now() - delivered.getTime() > s.returns.returnWindowDays * 86400000) return fail(400, `The ${s.returns.returnWindowDays}-day return window has closed`);
  if (order.returns.some((r) => r.status !== "REJECTED")) return fail(409, "A return request already exists for this order");
  await db.returnRequest.create({ data: { orderId: order.id, customerId: c.id, reason, details, refundAmount: order.total - order.shippingFee - order.codFee } });
  await notifyAdmin("return", `Return requested: ${order.orderNumber}`, reason, `/admin/returns`);
  return ok();
});
