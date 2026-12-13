import { ok, handler, clientIp } from "@/lib/api";
import { db } from "@/lib/db";
import { activeProduct, searchWhere } from "@/lib/catalog";
import { rateLimit } from "@/lib/rate-limit";

export const GET = handler(async (req: Request) => {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
  if (q.length < 2 || !rateLimit(`suggest:${clientIp(req)}`, 120, 60_000).allowed) return ok({ products: [], categories: [], brands: [] });
  const [products, categories, brands] = await Promise.all([
    db.product.findMany({
      where: { ...activeProduct, ...searchWhere(q) },
      orderBy: [{ soldCount: "desc" }],
      take: 6,
      select: { id: true, name: true, slug: true, sku: true, price: true, images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } }, category: { select: { name: true } } },
    }),
    db.category.findMany({ where: { active: true, name: { contains: q, mode: "insensitive" } }, take: 4, select: { name: true, slug: true } }),
    db.brand.findMany({ where: { active: true, name: { contains: q, mode: "insensitive" } }, take: 3, select: { name: true, slug: true } }),
  ]);
  return ok({ products: products.map((p) => ({ id: p.id, name: p.name, slug: p.slug, sku: p.sku, price: p.price, image: p.images[0]?.url ?? null, category: p.category.name })), categories, brands });
});
