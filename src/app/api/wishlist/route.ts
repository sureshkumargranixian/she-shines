import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";

const Body = z.object({ productId: z.string().min(1).max(40) });

export const POST = handler(async (req: Request) => {
  const c = await requireCustomer();
  const { productId } = Body.parse(await readJson(req));
  await db.wishlistItem.upsert({ where: { customerId_productId: { customerId: c.id, productId } }, create: { customerId: c.id, productId }, update: {} });
  return ok();
});

export const DELETE = handler(async (req: Request) => {
  const c = await requireCustomer();
  const { productId } = Body.parse(await readJson(req));
  await db.wishlistItem.deleteMany({ where: { customerId: c.id, productId } });
  return ok();
});
