import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { changeOrderStatus } from "@/lib/orders";
import { refundOrder } from "@/lib/admin/refunds";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "RETURNED", "REFUNDED"]), note: z.string().max(300).optional() }),
  z.object({
    action: z.literal("tracking"),
    courier: z.string().trim().max(60).optional().nullable(),
    trackingNumber: z.string().trim().max(80).optional().nullable(),
    trackingUrl: z.string().trim().max(300).refine((v) => !v || /^https:\/\//.test(v), "Tracking link must start with https://").optional().nullable(),
    estimatedDelivery: z.string().optional().nullable(),
  }),
  z.object({ action: z.literal("note"), adminNote: z.string().max(2000) }),
  z.object({ action: z.literal("refund"), amount: z.coerce.number().int().min(1), reason: z.string().max(300).default("") }),
]);

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdminApi("orders");
  const { id } = await params;
  const body = Body.parse(await readJson(req));
  const order = await db.order.findUnique({ where: { id }, select: { id: true, orderNumber: true } });
  if (!order) return fail(404, "Order not found");
  switch (body.action) {
    case "status":
      await changeOrderStatus(id, body.status, body.note || null, admin.name);
      break;
    case "tracking":
      await db.order.update({
        where: { id },
        data: {
          courier: body.courier || null,
          trackingNumber: body.trackingNumber || null,
          trackingUrl: body.trackingUrl || null,
          ...(body.estimatedDelivery ? { estimatedDelivery: new Date(body.estimatedDelivery) } : {}),
        },
      });
      break;
    case "note":
      await db.order.update({ where: { id }, data: { adminNote: body.adminNote || null } });
      break;
    case "refund":
      await refundOrder(id, body.amount, body.reason, admin.name);
      break;
  }
  await audit(admin.id, body.action, "order", id, `${order.orderNumber}${body.action === "status" ? " → " + body.status : ""}`);
  return ok();
});
