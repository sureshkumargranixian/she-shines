import { db } from "@/lib/db";
import { fail, handler } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { rateLimit } from "@/lib/rate-limit";
import { invoicePdfResponse } from "@/lib/invoice-response";

/** Customer's own invoice as a PDF download. */
export const GET = handler(async (_req: Request, { params }: { params: Promise<{ number: string }> }) => {
  const customer = await requireCustomer();
  if (!rateLimit(`invoice-pdf:${customer.id}`, 30, 60_000).allowed) return fail(429, "Too many downloads. Please wait a minute.");
  const order = await db.order.findFirst({ where: { orderNumber: (await params).number, customerId: customer.id }, select: { id: true } });
  if (!order) return fail(404, "Order not found");
  return invoicePdfResponse(order.id);
});
