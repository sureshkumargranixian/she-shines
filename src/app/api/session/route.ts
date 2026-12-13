import { ok, handler } from "@/lib/api";
import { getCustomer } from "@/lib/auth/customer";
import { cartCount } from "@/lib/cart";
import { db } from "@/lib/db";

export const GET = handler(async () => {
  const c = await getCustomer();
  const [count, wish] = await Promise.all([cartCount(), c ? db.wishlistItem.findMany({ where: { customerId: c.id }, select: { productId: true } }) : []]);
  return ok({ customer: c ? { id: c.id, name: c.name, phone: c.phone } : null, cartCount: count, wishlist: wish.map((w) => w.productId) }, { headers: { "cache-control": "no-store" } });
});
