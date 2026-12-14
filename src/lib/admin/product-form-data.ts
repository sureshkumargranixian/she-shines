import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import type { CatOpt } from "./product-types";

export async function productFormData() {
  const [cats, brands, attrs] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }], select: { id: true, name: true, parentId: true, attributeGroup: true, gstRate: true, hsnCode: true, parent: { select: { name: true, attributeGroup: true, gstRate: true, hsnCode: true } } } }),
    db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.attributeDefinition.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }] }),
  ]);
  const categories: CatOpt[] = cats.map((c) => ({
    id: c.id,
    name: c.name,
    parentId: c.parentId,
    parentName: c.parent?.name || null,
    group: c.attributeGroup !== "general" ? c.attributeGroup : c.parent?.attributeGroup || "general",
    gstRate: c.gstRate ?? c.parent?.gstRate ?? null,
    hsnCode: c.hsnCode || c.parent?.hsnCode || null,
  }));
  const s = await getSettings();
  const tax = { defaultGstRate: s.tax.defaultGstRate, newProductsPriceIncludesGst: s.tax.newProductsPriceIncludesGst };
  return { tax, categories, brands, attrs: attrs.map(({ id, group, key, label, type, options, required }) => ({ id, group, key, label, type, options, required })) };
}
