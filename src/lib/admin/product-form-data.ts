import { db } from "@/lib/db";
import type { CatOpt } from "./product-types";

export async function productFormData() {
  const [cats, brands, attrs] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }], select: { id: true, name: true, parentId: true, attributeGroup: true, parent: { select: { name: true, attributeGroup: true } } } }),
    db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.attributeDefinition.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }] }),
  ]);
  const categories: CatOpt[] = cats.map((c) => ({
    id: c.id,
    name: c.name,
    parentId: c.parentId,
    parentName: c.parent?.name || null,
    group: c.attributeGroup !== "general" ? c.attributeGroup : c.parent?.attributeGroup || "general",
  }));
  return { categories, brands, attrs: attrs.map(({ id, group, key, label, type, options, required }) => ({ id, group, key, label, type, options, required })) };
}
