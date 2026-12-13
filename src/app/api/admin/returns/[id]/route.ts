import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { changeOrderStatus, STATUS_FLOW } from "@/lib/orders";
import { refundOrder } from "@/lib/admin/refunds";

const Body = z.object({
  status: z.enum(["REQUESTED", "APPROVED", "REJECTED", "PICKED_UP", "REFUNDED"]),
  refundAmount: z.coerce.number().int().min(0).optional().nullable(),
  adminNote: z.string().max(2000).optional().nullable(),
});

export const PATCH = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdminApi("orders");
  const { id } = await params;
  const body = Body.parse(await readJson(req));
  const r = await db.returnRequest.findUnique({ where: { id }, include: { order: true } });
  if (!r) return fail(404, "Return request not found");
  if (r.status === "REFUNDED") return fail(400, "This return is already refunded");
  if (body.status === "PICKED_UP" && STATUS_FLOW[r.order.status].includes("RETURNED")) await changeOrderStatus(r.orderId, "RETURNED", "Return picked up", admin.name);
  if (body.status === "REFUNDED") {
    const amount = body.refundAmount || r.refundAmount || r.order.total;
    if (r.order.status !== "RETURNED" && STATUS_FLOW[r.order.status].includes("RETURNED")) await changeOrderStatus(r.orderId, "RETURNED", "Return received", admin.name);
    await refundOrder(r.orderId, amount, `Return ${r.reason}`, admin.name);
    body.refundAmount = amount;
  }
  await db.returnRequest.update({ where: { id }, data: { status: body.status, refundAmount: body.refundAmount ?? r.refundAmount, adminNote: body.adminNote ?? r.adminNote } });
  await audit(admin.id, "update", "return", id, `${r.order.orderNumber} → ${body.status}`);
  return ok();
});
