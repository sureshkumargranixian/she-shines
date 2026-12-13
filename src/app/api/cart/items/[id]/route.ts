import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { cartCount, getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";

async function ownedItem(id: string) {
  const cart = await getCart(false);
  const item = cart?.items.find((i) => i.id === id);
  if (!item) throw new HttpError(404, "Item not found in your bag");
  return item;
}

const Patch = z.object({ quantity: z.number().int().min(1).max(10).optional(), savedForLater: z.boolean().optional() });

export const PATCH = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const item = await ownedItem(id);
  const body = Patch.parse(await readJson(req));
  if (body.quantity) {
    const available = item.variant ? item.variant.stock : item.product.stock;
    if (body.quantity > available) throw new HttpError(409, `Only ${available} left in stock`);
  }
  await db.cartItem.update({ where: { id }, data: body });
  return ok({ cartCount: await cartCount() });
});

export const DELETE = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await ownedItem(id);
  await db.cartItem.delete({ where: { id } });
  return ok({ cartCount: await cartCount() });
});
