import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { buildCartView, cartCount, getCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";

export const GET = handler(async (req: Request) => {
  const url = new URL(req.url);
  const method = url.searchParams.get("method") === "express" ? "express" : "standard";
  const pm = url.searchParams.get("payment") === "COD" ? "COD" : url.searchParams.get("payment") === "ONLINE" ? "ONLINE" : undefined;
  const cart = await getCart(false);
  return ok(await buildCartView(cart, { method, paymentMethod: pm }), { headers: { "cache-control": "no-store" } });
});

const AddSchema = z.object({ productId: z.string().min(1).max(40), variantId: z.string().max(40).nullable().optional(), quantity: z.number().int().min(1).max(10).default(1) });

export const POST = handler(async (req: Request) => {
  const body = AddSchema.parse(await readJson(req));
  const product = await db.product.findFirst({ where: { id: body.productId, status: "ACTIVE" }, include: { variants: { where: { active: true } } } });
  if (!product) throw new HttpError(404, "This product is no longer available");
  let available = product.stock;
  if (product.variants.length) {
    const v = product.variants.find((x) => x.id === body.variantId);
    if (!v) throw new HttpError(400, "Please choose a size or shade");
    available = v.stock;
  } else if (body.variantId) throw new HttpError(400, "Invalid option");
  const cart = (await getCart(true))!;
  const variantId = product.variants.length ? body.variantId! : null;
  const existing = await db.cartItem.findFirst({ where: { cartId: cart.id, productId: product.id, variantId } });
  const qty = Math.min(10, (existing && !existing.savedForLater ? existing.quantity : 0) + body.quantity);
  if (available <= 0) throw new HttpError(409, "Sorry, this is out of stock");
  if (qty > available) throw new HttpError(409, `Only ${available} left in stock`);
  if (existing) await db.cartItem.update({ where: { id: existing.id }, data: { quantity: qty, savedForLater: false } });
  else await db.cartItem.create({ data: { cartId: cart.id, productId: product.id, variantId, quantity: qty } });
  await db.cart.update({ where: { id: cart.id }, data: { reminderSentAt: null } });
  return ok({ cartCount: await cartCount() });
});
