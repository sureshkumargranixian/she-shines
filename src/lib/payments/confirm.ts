import { db } from "@/lib/db";
import { onOrderConfirmed } from "@/lib/orders";

/** Marks a Razorpay payment as captured/paid. Idempotent — safe to call from both the browser callback and the webhook. */
export async function markRazorpayPaid(providerOrderId: string, providerPaymentId: string, method?: string, raw?: unknown) {
  const payment = await db.payment.findUnique({ where: { providerOrderId }, include: { order: true } });
  if (!payment) return null;
  if (payment.status === "PAID") return payment.order;
  const order = payment.order;
  const updated = await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "PAID", providerPaymentId, method, raw: raw ? (raw as object) : undefined } });
    if (order.status === "CANCELLED") {
      // Paid after the reservation expired: flag for manual review / refund.
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "PAID", adminNote: "Payment received after the order was auto-cancelled — please review and refund or re-confirm." } });
      return { ...order, late: true };
    }
    await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "PAID", status: "CONFIRMED" } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, status: "CONFIRMED", note: `Payment received (${method || "online"})`, by: "system" } });
    return { ...order, late: false };
  });
  if (!updated.late) await onOrderConfirmed(order.id);
  return order;
}

export async function markRazorpayFailed(providerOrderId: string, reason?: string) {
  const payment = await db.payment.findUnique({ where: { providerOrderId } });
  if (!payment || payment.status === "PAID") return;
  await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", raw: reason ? { reason } : undefined } });
  await db.order.update({ where: { id: payment.orderId }, data: { paymentStatus: "FAILED" } });
}
