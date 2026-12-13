import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { verifyPaymentSignature, fetchRazorpayPayment } from "@/lib/payments/razorpay";
import { markRazorpayPaid } from "@/lib/payments/confirm";

/** Browser callback after Razorpay Checkout. The signature is verified server-side before anything is marked paid. */
export const POST = handler(async (req: Request) => {
  const customer = await requireCustomer();
  const b = z.object({ razorpay_order_id: z.string().max(60), razorpay_payment_id: z.string().max(60), razorpay_signature: z.string().max(200) }).parse(await readJson(req));
  const payment = await db.payment.findUnique({ where: { providerOrderId: b.razorpay_order_id }, include: { order: true } });
  if (!payment || payment.order.customerId !== customer.id) return fail(404, "Order not found");
  if (!verifyPaymentSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) return fail(400, "Payment could not be verified. If money was deducted it will be refunded automatically.");
  // Double-check the payment state and amount with Razorpay.
  const p = await fetchRazorpayPayment(b.razorpay_payment_id);
  if (p.order_id !== b.razorpay_order_id || p.amount !== payment.amount * 100 || !["captured", "authorized"].includes(p.status)) {
    return fail(400, "Payment is not complete yet. We'll update your order as soon as it is confirmed.");
  }
  await markRazorpayPaid(b.razorpay_order_id, b.razorpay_payment_id, p.method, { status: p.status });
  return ok({ orderNumber: payment.order.orderNumber });
});
