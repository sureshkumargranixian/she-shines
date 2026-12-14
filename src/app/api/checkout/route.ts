import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { createOrderFromCart, restoreStock } from "@/lib/orders";
import { AddressSchema, BillingSchema } from "@/lib/validators";
import { checkEmail, checkName } from "@/lib/india";
import { env, razorpayConfigured } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { createRazorpayOrder } from "@/lib/payments/razorpay";
import { rateLimit } from "@/lib/rate-limit";

const Schema = z.object({
  addressId: z.string().max(40).optional(),
  address: AddressSchema.optional(),
  billing: BillingSchema.optional(),
  name: z.string().trim().superRefine((v, ctx) => { const m = checkName(v); if (m) ctx.addIssue({ code: "custom", message: m }); }),
  email: z.string().trim().max(120).optional().superRefine((v, ctx) => { const m = checkEmail(v || "", false); if (m) ctx.addIssue({ code: "custom", message: m }); }),
  method: z.enum(["standard", "express"]),
  paymentMethod: z.enum(["UPI", "CARD", "NETBANKING", "COD"]),
  note: z.string().trim().max(300).optional(),
});

export const POST = handler(async (req: Request) => {
  const customer = await requireCustomer();
  if (!rateLimit(`checkout:${customer.id}`, 10, 10 * 60_000).allowed) return fail(429, "Too many attempts. Please wait a few minutes.");
  const b = Schema.parse(await readJson(req));
  const settings = await getSettings();

  let address = b.address;
  if (b.addressId) {
    const a = await db.address.findFirst({ where: { id: b.addressId, customerId: customer.id } });
    if (!a) return fail(400, "Please choose a delivery address");
    address = { ...a };
  }
  if (!address) return fail(400, "Please add a delivery address");

  const online = b.paymentMethod !== "COD";
  if (online) {
    if (!razorpayConfigured()) return fail(400, "Online payment isn't available yet. Please choose Cash on Delivery.");
    const enabled = { UPI: settings.payments.upi, CARD: settings.payments.card, NETBANKING: settings.payments.netbanking }[b.paymentMethod as "UPI"];
    if (!enabled) return fail(400, "This payment method is currently unavailable");
  } else if (!settings.payments.cod) return fail(400, "Cash on Delivery is currently unavailable");

  const order = await createOrderFromCart(customer, { address, billing: b.billing, method: b.method, paymentMethod: b.paymentMethod, note: b.note, name: b.name, email: b.email || undefined });

  if (!online) return ok({ orderNumber: order.orderNumber });

  try {
    const rp = await createRazorpayOrder(order.total, order.orderNumber, { orderNumber: order.orderNumber, customerId: customer.id });
    await db.payment.updateMany({ where: { orderId: order.id, provider: "razorpay" }, data: { providerOrderId: rp.id } });
    return ok({
      orderNumber: order.orderNumber,
      razorpay: {
        key: env.razorpayKeyId,
        orderId: rp.id,
        amount: rp.amount,
        currency: "INR",
        name: settings.general.storeName,
        description: `Order ${order.orderNumber}`,
        prefill: { name: b.name, contact: `+91${customer.phone}`, email: b.email || undefined },
        method: b.paymentMethod === "UPI" ? "upi" : b.paymentMethod === "CARD" ? "card" : "netbanking",
      },
    });
  } catch (e) {
    console.error(e);
    // Release the reserved stock if the payment order could not be created
    await db.$transaction(async (tx) => {
      await restoreStock(order.id, tx);
      await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", cancelReason: "Payment gateway unavailable" } });
    });
    return fail(502, "We couldn't start the payment. Please try again or choose Cash on Delivery.");
  }
});
