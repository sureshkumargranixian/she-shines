import type { Prisma } from "@prisma/client";

export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "RETURNED", "REFUNDED"] as const;

export function orderWhere(sp: Record<string, string | undefined>): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (sp.status === "open") where.status = { in: ["PENDING", "CONFIRMED", "PROCESSING"] };
  else if (sp.status && (ORDER_STATUSES as readonly string[]).includes(sp.status)) where.status = sp.status as Prisma.EnumOrderStatusFilter["equals"];
  if (sp.payment && ["PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED", "COD_PENDING", "AUTHORIZED"].includes(sp.payment)) where.paymentStatus = sp.payment as "PAID";
  if (sp.method && ["UPI", "CARD", "NETBANKING", "COD", "ONLINE"].includes(sp.method)) where.paymentMethod = sp.method as "COD";
  if (sp.q) {
    const q = sp.q.trim();
    where.OR = [
      { orderNumber: { contains: q, mode: "insensitive" } },
      { invoiceNumber: { contains: q, mode: "insensitive" } },
      { shipName: { contains: q, mode: "insensitive" } },
      { shipPhone: { contains: q.replace(/\D/g, "") || q } },
      { trackingNumber: { contains: q, mode: "insensitive" } },
      { shipPincode: { startsWith: q } },
    ];
  }
  const range: Prisma.DateTimeFilter = {};
  if (sp.from && !Number.isNaN(Date.parse(sp.from))) range.gte = new Date(sp.from + "T00:00:00+05:30");
  if (sp.to && !Number.isNaN(Date.parse(sp.to))) range.lt = new Date(new Date(sp.to + "T00:00:00+05:30").getTime() + 86_400_000);
  if (range.gte || range.lt) where.placedAt = range;
  if (sp.customer) where.customerId = sp.customer;
  return where;
}
