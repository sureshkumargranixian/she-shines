import { ok, handler } from "@/lib/api";
import { db } from "@/lib/db";
import { variantLabel } from "@/lib/cart";

export const GET = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const p = await db.product.findUnique({ where: { id }, select: { price: true, mrp: true, variants: { where: { active: true }, orderBy: { sortOrder: "asc" } } } });
  return ok({ variants: (p?.variants ?? []).map((v) => ({ id: v.id, label: v.size || v.shade || v.color || variantLabel(v) || v.sku, stock: v.stock, price: v.price ?? p!.price, mrp: v.mrp ?? p!.mrp })) });
});
