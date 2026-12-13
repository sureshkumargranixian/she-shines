import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { changeOrderStatus } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { notifyAdmin } from "@/lib/messaging";

export const POST = handler(async (req: Request, ctx: { params: Promise<{ number: string }> }) => {
  const c = await requireCustomer();
  const { number } = await ctx.params;
  const { reason, details } = z.object({ reason: z.string().min(2).max(120), details: z.string().max(500).optional() }).parse(await readJson(req));
  const order = await db.order.findFirst({ where: { orderNumber: number, customerId: c.id } });
  if (!order) return fail(404, "Order not found");
  const s = await getSettings();
  if (!s.returns.cancellableStatuses.includes(order.status)) return fail(400, "This order can no longer be cancelled. You can request a return after delivery.");
  await changeOrderStatus(order.id, "CANCELLED", `Cancelled by customer: ${reason}${details ? ` — ${details}` : ""}`, "customer");
  if (order.paymentStatus === "PAID") await notifyAdmin("order", `Refund needed: ${order.orderNumber}`, "Prepaid order cancelled by customer", `/admin/orders/${order.id}`);
  else await notifyAdmin("order", `Order ${order.orderNumber} cancelled by customer`, reason, `/admin/orders/${order.id}`);
  return ok();
});
