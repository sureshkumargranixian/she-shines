import type { BillingInput } from "@/lib/validators";
import { assignInvoiceNumber } from "@/lib/invoices";
import { randomInt } from "node:crypto";
import type { Customer, OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";
import { buildCartView, getCart } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { checkPincode } from "@/lib/delivery";
import { notifyAdmin, sendEmail, sendSms } from "@/lib/messaging";
import { formatINR } from "@/lib/utils";
import { orderGst } from "@/lib/pricing";
import { isInterState, resolveGst, taxCategorySelect } from "@/lib/tax";

export function newOrderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `SS${ymd}${randomInt(10000, 99999)}`;
}

export type CheckoutAddress = {
  fullName: string;
  phone: string;
  house: string;
  street: string;
  area: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
};

/** Allowed status transitions for admin updates. */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "SHIPPED", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED", "RETURNED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "RETURNED"],
  DELIVERED: ["RETURNED", "REFUNDED"],
  CANCELLED: ["REFUNDED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

/** Creates an order from the customer's cart. Prices, stock and coupon are re-validated on the server. */
/** Bill-to snapshot: the given billing details, or the delivery address when "same as delivery". */
function billingFields(input: { address: CheckoutAddress; billing?: BillingInput }) {
  const a = input.address;
  const b: BillingInput = input.billing ?? {
    name: a.fullName,
    phone: a.phone,
    address: [a.house, a.street, a.area].filter(Boolean).join(", "),
    city: a.city,
    state: a.state,
    pincode: a.pincode,
    gstin: "",
    businessName: "",
  };
  return {
    billName: b.name,
    billPhone: b.phone,
    billAddress: b.address,
    billCity: b.city,
    billState: b.state,
    billPincode: b.pincode,
    billGstin: b.gstin || null,
    billBusinessName: b.businessName || null,
  };
}

export async function createOrderFromCart(
  customer: Customer,
  input: { address: CheckoutAddress; billing?: BillingInput; method: "standard" | "express"; paymentMethod: PaymentMethod; note?: string; email?: string; name?: string },
) {
  const settings = await getSettings();
  const cart = await getCart(false);
  if (!cart) throw new HttpError(400, "Your cart is empty");
  const isCod = input.paymentMethod === "COD";
  const view = await buildCartView(cart, { method: input.method, paymentMethod: isCod ? "COD" : "ONLINE" });
  if (!view.active.length) throw new HttpError(400, "Your cart is empty");
  if (view.hasIssues) throw new HttpError(409, "Some items in your cart need attention. Please review your cart.");
  if (view.totals.couponError && view.couponInput) throw new HttpError(409, view.totals.couponError);
  if (isCod && !view.codAllowed) throw new HttpError(400, "Cash on Delivery is not available for this order");
  if (input.method === "express" && !settings.shipping.expressEnabled) throw new HttpError(400, "Express delivery is not available");

  const zone = await checkPincode(input.address.pincode);
  if (!zone.serviceable) throw new HttpError(400, zone.message);
  if (isCod && !zone.codAvailable) throw new HttpError(400, "Cash on Delivery is not available for this PIN code");

  // Coupon usage limits
  let couponId: string | null = null;
  if (view.totals.couponCode) {
    const coupon = await db.coupon.findUnique({ where: { code: view.totals.couponCode } });
    if (coupon) {
      if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) throw new HttpError(409, "This coupon has reached its usage limit");
      const used = await db.order.count({ where: { customerId: customer.id, couponCode: coupon.code, status: { notIn: ["CANCELLED"] } } });
      if (coupon.perCustomerLimit != null && used >= coupon.perCustomerLimit) throw new HttpError(409, "You have already used this coupon");
      if (coupon.firstOrderOnly) {
        const prior = await db.order.count({ where: { customerId: customer.id, status: { notIn: ["CANCELLED"] } } });
        if (prior > 0) throw new HttpError(409, "This coupon is only for your first order");
      }
      couponId = coupon.id;
    }
  }

  const days = zone.deliveryDays - (input.method === "express" ? settings.shipping.expressDaysSaved : 0);
  const estimatedDelivery = new Date(Date.now() + Math.max(1, days) * 86400000);

  // Cancel this customer's earlier unpaid online orders so their reserved stock is released.
  await cancelUnpaidOrders({ customerId: customer.id });

  const order = await db.$transaction(async (tx) => {
    // Reserve stock atomically – conditional decrement prevents overselling.
    for (const l of view.active) {
      if (l.variantId) {
        const r = await tx.productVariant.updateMany({ where: { id: l.variantId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
        if (r.count !== 1) throw new HttpError(409, `${l.name} just went out of stock`);
        await tx.product.update({ where: { id: l.productId }, data: { stock: { decrement: l.quantity } } });
      } else {
        const r = await tx.product.updateMany({ where: { id: l.productId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
        if (r.count !== 1) throw new HttpError(409, `${l.name} just went out of stock`);
      }
    }
    const products = await tx.product.findMany({ where: { id: { in: view.active.map((l) => l.productId) } }, select: { id: true, sku: true, gstRate: true, hsnCode: true, category: { select: { name: true, ...taxCategorySelect } } } });
    const variants = await tx.productVariant.findMany({ where: { id: { in: view.active.map((l) => l.variantId!).filter(Boolean) } }, select: { id: true, sku: true } });

    // GST contained in the (inclusive) prices, with the coupon discount shared across lines.
    const taxOf = view.active.map((l) => {
      const p = products.find((x) => x.id === l.productId);
      return p ? resolveGst(p, settings) : { rate: settings.tax.defaultGstRate, hsn: null };
    });
    const gst = orderGst(
      view.active.map((l, i) => ({ total: l.price * l.quantity, rate: taxOf[i].rate })),
      view.totals.couponDiscount,
      view.totals.shippingFee + view.totals.codFee,
      settings.tax.chargesFollowItems
        ? taxOf[view.active.reduce((best, l, i, arr) => (l.price * l.quantity > arr[best].price * arr[best].quantity ? i : best), 0)].rate
        : settings.tax.chargesGstRate,
    );

    const created = await tx.order.create({
      data: {
        orderNumber: newOrderNumber(),
        customerId: customer.id,
        status: isCod ? "CONFIRMED" : "PENDING",
        paymentMethod: input.paymentMethod,
        paymentStatus: isCod ? "COD_PENDING" : "PENDING",
        subtotal: view.totals.subtotal,
        mrpTotal: view.totals.mrpTotal,
        discount: view.totals.couponDiscount,
        couponCode: view.totals.couponCode,
        shippingFee: view.totals.shippingFee,
        codFee: view.totals.codFee,
        total: view.totals.total,
        taxablePaise: gst.taxablePaise,
        gstPaise: gst.gstPaise,
        chargesGstPaise: gst.chargesGstPaise,
        interState: isInterState(input.address.state, settings),
        shipName: input.address.fullName,
        shipPhone: input.address.phone,
        shipHouse: input.address.house,
        shipStreet: input.address.street,
        shipArea: input.address.area,
        shipCity: input.address.city,
        shipDistrict: input.address.district,
        shipState: input.address.state,
        shipPincode: input.address.pincode,
        ...billingFields(input),
        seller: settings.company,
        shippingMethod: input.method,
        estimatedDelivery,
        customerNote: input.note || null,
        items: {
          create: view.active.map((l, i) => {
            const p = products.find((x) => x.id === l.productId);
            const v = variants.find((x) => x.id === l.variantId);
            return {
              productId: l.productId,
              variantId: l.variantId,
              name: l.name,
              sku: v?.sku || p?.sku || "",
              variantLabel: l.variantLabel,
              image: l.image,
              categoryName: p?.category.name,
              mrp: l.mrp,
              price: l.price,
              quantity: l.quantity,
              total: l.price * l.quantity,
              gstRate: taxOf[i].rate,
              hsnCode: taxOf[i].hsn,
              taxablePaise: gst.lines[i].taxablePaise,
              gstPaise: gst.lines[i].gstPaise,
            };
          }),
        },
        history: { create: { status: isCod ? "CONFIRMED" : "PENDING", note: isCod ? "Order placed with Cash on Delivery" : "Awaiting online payment", by: "customer" } },
        payments: { create: { provider: isCod ? "cod" : "razorpay", amount: view.totals.total, status: isCod ? "COD_PENDING" : "PENDING" } },
      },
      include: { items: true },
    });
    if (couponId) await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
    const profile: Prisma.CustomerUpdateInput = {};
    if (input.name && !customer.name) profile.name = input.name;
    if (input.email && !customer.email) profile.email = input.email;
    if (Object.keys(profile).length) await tx.customer.update({ where: { id: customer.id }, data: profile });
    return created;
  });

  if (isCod) await onOrderConfirmed(order.id);
  return order;
}

/** Called once an order is confirmed (COD placed or online payment verified). */
export async function onOrderConfirmed(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true, customer: true } });
  if (!order) return;
  // A confirmed sale gets the next GST invoice number now (COD on placing, online on payment).
  await assignInvoiceNumber(order.id).catch((e) => console.error("Invoice number", e));
  // Sold counters
  for (const item of order.items) {
    if (item.productId) await db.product.update({ where: { id: item.productId }, data: { soldCount: { increment: item.quantity } } }).catch(() => {});
  }
  // Clear purchased items from the cart
  const cart = await db.cart.findUnique({ where: { customerId: order.customerId } });
  if (cart) {
    await db.cartItem.deleteMany({ where: { cartId: cart.id, savedForLater: false } });
    await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
  }
  await notifyAdmin("order", `New order ${order.orderNumber}`, `${formatINR(order.total)} · ${order.paymentMethod === "COD" ? "Cash on Delivery" : "Paid online"}`, `/admin/orders/${order.id}`);
  await checkLowStock(order.items.map((i) => i.productId).filter(Boolean) as string[]);

  const settings = await getSettings();
  if (settings.notifications.orderSms) {
    await sendSms(order.shipPhone, `Thank you for shopping with SHE SHINES! Your order ${order.orderNumber} of ${formatINR(order.total)} is confirmed.`, "order_confirmed", { order: order.orderNumber });
  }
  if (settings.notifications.orderEmail && order.customer.email) {
    await sendEmail(order.customer.email, `Order ${order.orderNumber} confirmed`, `<p>Hi ${order.shipName},</p><p>Your SHE SHINES order <b>${order.orderNumber}</b> for ${formatINR(order.total)} is confirmed. We'll let you know when it ships.</p>`, "order_confirmed");
  }
  if (settings.notifications.adminEmail) {
    await sendEmail(settings.notifications.adminEmail, `New order ${order.orderNumber}`, `<p>New order ${order.orderNumber} for ${formatINR(order.total)}.</p>`, "admin_new_order");
  }
}

export async function checkLowStock(productIds: string[]) {
  const settings = await getSettings();
  if (!settings.notifications.lowStockAlerts) return;
  const products = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, stock: true, lowStockAt: true } });
  for (const p of products) {
    if (p.stock <= p.lowStockAt) await notifyAdmin("stock", `Low stock: ${p.name}`, `${p.stock} left`, `/admin/products/${p.id}`);
  }
}

/** Puts reserved stock back. Idempotent through `stockRestored`. */
export async function restoreStock(orderId: string, tx: Prisma.TransactionClient = db) {
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order || order.stockRestored) return;
  for (const i of order.items) {
    if (i.variantId) await tx.productVariant.updateMany({ where: { id: i.variantId }, data: { stock: { increment: i.quantity } } });
    if (i.productId) await tx.product.updateMany({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
  }
  if (order.couponCode) await tx.coupon.updateMany({ where: { code: order.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
  await tx.order.update({ where: { id: orderId }, data: { stockRestored: true } });
}

/** Cancels unpaid online orders (older than `olderThanMinutes`) and releases their stock. */
export async function cancelUnpaidOrders(opts: { customerId?: string; olderThanMinutes?: number } = {}) {
  const where: Prisma.OrderWhereInput = {
    status: "PENDING",
    paymentStatus: { in: ["PENDING", "FAILED"] },
    paymentMethod: { not: "COD" },
    ...(opts.customerId ? { customerId: opts.customerId } : {}),
    ...(opts.olderThanMinutes ? { placedAt: { lt: new Date(Date.now() - opts.olderThanMinutes * 60000) } } : {}),
  };
  const stale = await db.order.findMany({ where, select: { id: true } });
  for (const o of stale) {
    await db.$transaction(async (tx) => {
      await restoreStock(o.id, tx);
      await tx.order.update({ where: { id: o.id }, data: { status: "CANCELLED", cancelReason: "Payment not completed" } });
      await tx.orderStatusHistory.create({ data: { orderId: o.id, status: "CANCELLED", note: "Payment not completed — order released", by: "system" } });
    });
  }
  return stale.length;
}

export async function changeOrderStatus(orderId: string, status: OrderStatus, note: string | null, by: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new HttpError(404, "Order not found");
  if (order.status === status) return order;
  if (!STATUS_FLOW[order.status].includes(status)) throw new HttpError(400, `Cannot move an order from ${order.status} to ${status}`);
  const updated = await db.$transaction(async (tx) => {
    if (status === "CANCELLED" || status === "RETURNED") await restoreStock(orderId, tx);
    const data: Prisma.OrderUpdateInput = { status };
    if (status === "CANCELLED" && note) data.cancelReason = note;
    if (status === "DELIVERED" && order.paymentMethod === "COD") data.paymentStatus = "PAID";
    if (status === "REFUNDED") data.paymentStatus = "REFUNDED";
    const u = await tx.order.update({ where: { id: orderId }, data });
    if (status === "DELIVERED" && order.paymentMethod === "COD") await tx.payment.updateMany({ where: { orderId, provider: "cod" }, data: { status: "PAID" } });
    await tx.orderStatusHistory.create({ data: { orderId, status, note, by } });
    return u;
  });
  const settings = await getSettings();
  if (settings.notifications.orderSms && ["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].includes(status)) {
    const msg: Record<string, string> = {
      SHIPPED: `Your SHE SHINES order ${order.orderNumber} has shipped${updated.trackingNumber ? `. Tracking: ${updated.trackingNumber}` : ""}.`,
      OUT_FOR_DELIVERY: `Your SHE SHINES order ${order.orderNumber} is out for delivery today.`,
      DELIVERED: `Your SHE SHINES order ${order.orderNumber} has been delivered. We hope you love it!`,
      CANCELLED: `Your SHE SHINES order ${order.orderNumber} has been cancelled.`,
    };
    await sendSms(order.shipPhone, msg[status], `order_${status.toLowerCase()}`, { order: order.orderNumber });
  }
  return updated;
}
