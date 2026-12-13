import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { getResource } from "@/lib/admin/resources";
import { buildData, delegate, recomputeRating, serialise, setCollectionProducts } from "@/lib/admin/resource-server";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";

type Ctx = { params: Promise<{ resource: string; id: string }> };

async function load(resource: string, id: string) {
  const res = getResource(resource);
  if (!res) throw new HttpError(404, "Unknown section");
  const row = await delegate(res.model).findFirst({ where: { ...(res.where || {}), id }, include: res.include });
  if (!row) throw new HttpError(404, "This item no longer exists");
  return { res, row };
}

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { resource, id } = await params;
  const { res, row } = await load(resource, id);
  await requireAdminApi(res.permission);
  const out = serialise(row);
  if (res.model === "collection") {
    const cps = await db.collectionProduct.findMany({ where: { collectionId: id }, orderBy: { sortOrder: "asc" }, select: { productId: true } });
    out.productIds = cps.map((c) => c.productId);
  }
  return ok({ row: out });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { resource, id } = await params;
  const { res } = await load(resource, id);
  const admin = await requireAdminApi(res.permission);
  const { data, collectionProducts } = await buildData(res, await readJson(req), "update", id);
  const row = await delegate(res.model).update({ where: { id }, data });
  if (res.model === "collection") await setCollectionProducts(id, collectionProducts);
  if (res.model === "review") await recomputeRating(row.productId);
  await audit(admin.id, "update", res.key, id, Object.keys(data).join(", "));
  return ok({ row: serialise(row) });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { resource, id } = await params;
  const { res, row } = await load(resource, id);
  if (res.canDelete === false) return fail(400, "This item can't be deleted");
  const admin = await requireAdminApi(res.permission);
  if (res.model === "category") {
    const products = await db.product.count({ where: { OR: [{ categoryId: id }, { category: { parentId: id } }] } });
    if (products > 0) return fail(409, `Move or delete the ${products} product(s) in this category first, or hide the category instead.`);
  }
  if (res.model === "brand") await db.product.updateMany({ where: { brandId: id }, data: { brandId: null } });
  if (res.model === "adminUser") {
    if (id === admin.id) return fail(400, "You can't delete your own account");
    if (row.role === "SUPER_ADMIN" && (await db.adminUser.count({ where: { role: "SUPER_ADMIN", active: true } })) <= 1)
      return fail(400, "Keep at least one active owner account");
  }
  if (res.model === "productVariant") {
    const used = await db.orderItem.count({ where: { variantId: id } });
    if (used) return fail(409, "This variant has orders. Turn it off instead of deleting it.");
  }
  await delegate(res.model).delete({ where: { id } });
  if (res.model === "review") await recomputeRating(row.productId);
  await audit(admin.id, "delete", res.key, id, String(row.name || row.title || row.label || row.code || ""));
  return ok();
});
