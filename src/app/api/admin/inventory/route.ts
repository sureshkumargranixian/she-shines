import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";

const Body = z.object({
  items: z.array(z.object({ productId: z.string(), variantId: z.string().nullable().optional(), stock: z.coerce.number().int().min(0).max(1_000_000) })).min(1).max(500),
});

export const POST = handler(async (req: Request) => {
  const admin = await requireAdminApi("catalog");
  const { items } = Body.parse(await readJson(req));
  const touched = new Set<string>();
  await db.$transaction(async (tx) => {
    for (const it of items) {
      if (it.variantId) await tx.productVariant.updateMany({ where: { id: it.variantId, productId: it.productId }, data: { stock: it.stock } });
      else await tx.product.updateMany({ where: { id: it.productId, variants: { none: {} } }, data: { stock: it.stock } });
      touched.add(it.productId);
    }
    // keep product totals in sync with variants
    for (const id of touched) {
      const agg = await tx.productVariant.aggregate({ where: { productId: id, active: true }, _sum: { stock: true }, _count: true });
      if (agg._count) await tx.product.update({ where: { id }, data: { stock: agg._sum.stock || 0 } });
    }
  });
  await audit(admin.id, "stock", "inventory", undefined, `${items.length} rows`);
  return ok({ updated: items.length });
});
