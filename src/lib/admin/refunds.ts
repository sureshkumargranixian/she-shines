import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";
import { refundRazorpayPayment } from "@/lib/payments/razorpay";
import { razorpayConfigured } from "@/lib/env";
import { changeOrderStatus, STATUS_FLOW } from "@/lib/orders";

/**
 * Refunds an order. Online (Razorpay) payments are refunded through the gateway;
 * COD / offline payments are recorded as a manual refund (paid back by UPI/bank/cash).
 */
export async function refundOrder(orderId: string, amount: number, reason: string, by: string) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: true } });
  if (!order) throw new HttpError(404, "Order not found");
  const paid = order.payments.filter((p) => p.status === "PAID" || p.status === "PARTIALLY_REFUNDED");
  const already = order.payments.reduce((s, p) => s + p.refundedAmount, 0);
  const refundable = order.total - already;
  if (!["PAID", "PARTIALLY_REFUNDED"].includes(order.paymentStatus) && !(order.paymentMethod === "COD" && order.status === "DELIVERED"))
    throw new HttpError(400, "This order hasn't been paid, so there is nothing to refund");
  if (amount < 1 || amount > refundable) throw new HttpError(400, `Refund must be between ₹1 and ₹${refundable}`);

  const online = paid.find((p) => p.provider === "razorpay" && p.providerPaymentId);
  let note = `₹${amount} refunded`;
  if (online) {
    if (!razorpayConfigured()) throw new HttpError(400, "Razorpay keys aren't configured on the server, so the refund can't be sent");
    try {
      const r = await refundRazorpayPayment(online.providerPaymentId!, amount);
      note += ` via Razorpay (${r.id})`;
    } catch (e) {
      throw new HttpError(502, (e as Error).message.slice(0, 200));
    }
    await db.payment.update({ where: { id: online.id }, data: { refundedAmount: { increment: amount }, status: online.refundedAmount + amount >= online.amount ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
  } else {
    note += " manually (COD/offline)";
    const p = paid[0] || order.payments[0];
    if (p) await db.payment.update({ where: { id: p.id }, data: { refundedAmount: { increment: amount } } });
  }
  const full = already + amount >= order.total;
  await db.order.update({ where: { id: orderId }, data: { paymentStatus: full ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
  await db.orderStatusHistory.create({ data: { orderId, status: order.status, note: `${note}${reason ? ` — ${reason}` : ""}`, by } });
  if (full && STATUS_FLOW[order.status].includes("REFUNDED")) await changeOrderStatus(orderId, "REFUNDED", reason || "Refund completed", by);
  return { refunded: amount, full };
}
