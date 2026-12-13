import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth/customer";

export async function requireCustomerPage(next: string) {
  const c = await getCustomer();
  if (!c) redirect(`/login?next=${encodeURIComponent(next)}`);
  return c;
}

export async function getOwnOrder(orderNumber: string, customerId: string) {
  const order = await db.order.findFirst({
    where: { orderNumber, customerId },
    include: { items: true, history: { orderBy: { createdAt: "asc" } }, returns: { orderBy: { createdAt: "desc" } }, payments: true },
  });
  if (!order) notFound();
  return order;
}
