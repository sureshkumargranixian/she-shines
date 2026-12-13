import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { notifyAdmin } from "@/lib/messaging";
import { rateLimit } from "@/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  const c = await requireCustomer();
  if (!rateLimit(`review:${c.id}`, 5, 60 * 60_000).allowed) return fail(429, "You've posted several reviews recently. Please try later.");
  const b = z.object({ productId: z.string().max(40), rating: z.number().int().min(1).max(5), title: z.string().trim().max(80).nullish(), body: z.string().trim().min(10, "Please write at least 10 characters").max(1500) }).parse(await readJson(req));
  const product = await db.product.findUnique({ where: { id: b.productId }, select: { id: true, name: true } });
  if (!product) return fail(404, "Product not found");
  const existing = await db.review.findFirst({ where: { productId: b.productId, customerId: c.id } });
  if (existing) return fail(409, "You have already reviewed this product");
  const purchased = await db.orderItem.count({ where: { productId: b.productId, order: { customerId: c.id, status: "DELIVERED" } } });
  await db.review.create({ data: { productId: b.productId, customerId: c.id, name: c.name || "Customer", rating: b.rating, title: b.title || null, body: b.body, verified: purchased > 0 } });
  await notifyAdmin("review", `New review on ${product.name}`, `${b.rating}★ — awaiting approval`, "/admin/r/reviews");
  return ok();
});
