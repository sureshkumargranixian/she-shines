import { ok, handler } from "@/lib/api";
import { db } from "@/lib/db";
import { activeProduct } from "@/lib/catalog";

export const GET = handler(async (req: Request) => {
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").filter(Boolean).slice(0, 40);
  const rows = await db.product.findMany({ where: { ...activeProduct, id: { in: ids } }, select: { id: true, name: true, slug: true, price: true, mrp: true, stock: true, images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } }, variants: { where: { active: true }, select: { stock: true } } } });
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return ok({ products: rows.map(({ images, variants, ...r }) => ({ ...r, image: images[0]?.url ?? null, hasVariants: variants.length > 0, inStock: variants.length ? variants.some((v) => v.stock > 0) : r.stock > 0 })) });
});
