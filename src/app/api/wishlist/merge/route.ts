import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";

export const POST = handler(async (req: Request) => {
  const c = await requireCustomer();
  const { productIds } = z.object({ productIds: z.array(z.string().max(40)).max(200) }).parse(await readJson(req));
  const valid = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true } });
  await db.wishlistItem.createMany({ data: valid.map((p) => ({ customerId: c.id, productId: p.id })), skipDuplicates: true });
  const all = await db.wishlistItem.findMany({ where: { customerId: c.id }, select: { productId: true } });
  return ok({ wishlist: all.map((w) => w.productId) });
});
