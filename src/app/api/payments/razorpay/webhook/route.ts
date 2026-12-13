import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";
import { markRazorpayFailed, markRazorpayPaid } from "@/lib/payments/confirm";

/**
 * Razorpay webhook (configure in Razorpay Dashboard → Webhooks):
 *   URL: {APP_URL}/api/payments/razorpay/webhook
 *   Events: payment.captured, payment.failed, order.paid, refund.processed
 * The raw body is verified with RAZORPAY_WEBHOOK_SECRET; events are de-duplicated.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  if (!verifyWebhookSignature(raw, signature)) return new Response("invalid signature", { status: 400 });
  const eventId = req.headers.get("x-razorpay-event-id") || "";
  let body: { event: string; payload: Record<string, { entity: Record<string, unknown> }> };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  if (eventId) {
    const seen = await db.webhookEvent.findUnique({ where: { id: eventId } });
    if (seen) return new Response("ok");
  }
  const pay = body.payload?.payment?.entity as { id: string; order_id: string; method?: string; error_description?: string } | undefined;
  if ((body.event === "payment.captured" || body.event === "order.paid") && pay?.order_id) await markRazorpayPaid(pay.order_id, pay.id, pay.method, { event: body.event });
  if (body.event === "payment.failed" && pay?.order_id) await markRazorpayFailed(pay.order_id, pay.error_description);
  if (body.event === "refund.processed") {
    const refund = body.payload?.refund?.entity as { payment_id: string; amount: number } | undefined;
    if (refund) {
      const p = await db.payment.findFirst({ where: { providerPaymentId: refund.payment_id } });
      if (p) await db.payment.update({ where: { id: p.id }, data: { refundedAmount: Math.round(refund.amount / 100) } });
    }
  }
  if (eventId) await db.webhookEvent.create({ data: { id: eventId, provider: "razorpay", event: body.event } }).catch(() => {});
  return new Response("ok");
}
