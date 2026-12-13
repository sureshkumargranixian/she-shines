import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { saveProduct } from "@/lib/admin/products";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const admin = await requireAdminApi("catalog");
  const { id } = await params;
  if (!(await db.product.findUnique({ where: { id }, select: { id: true } }))) return fail(404, "Product not found");
  const product = await saveProduct(await readJson(req), id);
  await audit(admin.id, "update", "product", id, product.name);
  return ok({ id, slug: product.slug });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const admin = await requireAdminApi("catalog");
  const { id } = await params;
  const p = await db.product.findUnique({ where: { id }, select: { name: true, _count: { select: { orderItems: true } } } });
  if (!p) return fail(404, "Product not found");
  if (p._count.orderItems > 0) {
    // keep order history intact: archive instead of deleting
    await db.product.update({ where: { id }, data: { status: "ARCHIVED" } });
    await audit(admin.id, "archive", "product", id, p.name);
    return ok({ archived: true, message: "This product has orders, so it was archived (hidden from the store) instead of deleted." });
  }
  await db.product.delete({ where: { id } });
  await audit(admin.id, "delete", "product", id, p.name);
  return ok({ deleted: true });
});
