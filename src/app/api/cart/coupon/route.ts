import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { buildCartView, getCart } from "@/lib/cart";
import { db } from "@/lib/db";

export const POST = handler(async (req: Request) => {
  const { code } = z.object({ code: z.string().trim().min(2).max(30) }).parse(await readJson(req));
  const cart = await getCart(false);
  if (!cart) return fail(400, "Your bag is empty");
  const view = await buildCartView(cart, { couponOverride: code.toUpperCase() });
  if (view.totals.couponError) return fail(400, view.totals.couponError);
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: code.toUpperCase() } });
  return ok({ ok: true, discount: view.totals.couponDiscount });
});

export const DELETE = handler(async () => {
  const cart = await getCart(false);
  if (cart) await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
  return ok();
});
