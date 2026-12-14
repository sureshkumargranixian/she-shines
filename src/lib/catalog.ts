import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { discountPercent } from "@/lib/utils";
import { expireSales } from "@/lib/offers";

export const productCardSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  price: true,
  mrp: true,
  stock: true,
  isBestSeller: true,
  isNewArrival: true,
  isTrending: true,
  saleEndsAt: true,
  ratingAvg: true,
  ratingCount: true,
  images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" }, take: 2 },
  brand: { select: { name: true } },
  variants: { where: { active: true }, select: { id: true, stock: true }, take: 1 },
} satisfies Prisma.ProductSelect;

export type ProductCardData = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

export const activeProduct: Prisma.ProductWhereInput = { status: "ACTIVE", category: { active: true } };

export const getCategoryTree = cache(async () => {
  const all = await db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  const roots = all.filter((c) => !c.parentId);
  return roots.map((r) => ({ ...r, children: all.filter((c) => c.parentId === r.id) }));
});

export const getAllCategories = cache(async () => db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }));

/** Returns ids of a category and all of its descendants. */
export async function categoryWithDescendants(categoryId: string) {
  const all = await getAllCategories();
  const ids = new Set([categoryId]);
  let added = true;
  while (added) {
    added = false;
    for (const c of all) if (c.parentId && ids.has(c.parentId) && !ids.has(c.id) && c.active) {
      ids.add(c.id);
      added = true;
    }
  }
  return [...ids];
}

/** A category id plus all ancestors (for coupon/category matching). */
export async function categoryAncestors(categoryId: string) {
  const all = await getAllCategories();
  const out: string[] = [];
  let cur = all.find((c) => c.id === categoryId);
  while (cur) {
    out.push(cur.id);
    cur = cur.parentId ? all.find((c) => c.id === cur!.parentId) : undefined;
  }
  return out;
}

export async function getProductsForRail(source: string, opts: { limit?: number; productIds?: string[]; categoryId?: string; excludeId?: string } = {}) {
  await expireSales();
  const limit = opts.limit ?? 10;
  const where: Prisma.ProductWhereInput = { ...activeProduct, ...(opts.excludeId ? { id: { not: opts.excludeId } } : {}) };
  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ soldCount: "desc" }];
  switch (source) {
    case "bestseller":
      where.isBestSeller = true;
      orderBy = [{ soldCount: "desc" }, { createdAt: "desc" }];
      break;
    case "new":
      orderBy = [{ isNewArrival: "desc" }, { createdAt: "desc" }];
      break;
    case "trending":
      orderBy = [{ isTrending: "desc" }, { viewCount: "desc" }];
      break;
    case "featured":
      where.isFeatured = true;
      break;
    case "favourites":
      orderBy = [{ ratingAvg: "desc" }, { ratingCount: "desc" }];
      break;
    case "recommended":
      orderBy = [{ isFeatured: "desc" }, { ratingAvg: "desc" }, { soldCount: "desc" }];
      break;
    case "category":
      if (opts.categoryId) where.categoryId = { in: await categoryWithDescendants(opts.categoryId) };
      break;
    case "manual":
      if (!opts.productIds?.length) return [];
      where.id = { in: opts.productIds };
      break;
  }
  const items = await db.product.findMany({ where, orderBy, take: limit, select: productCardSelect });
  if (source === "manual" && opts.productIds) {
    const order = new Map(opts.productIds.map((id, i) => [id, i]));
    items.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }
  return items;
}

// ───────────────────────────── Listing with facets ─────────────────────────────

export type ListingParams = Record<string, string | string[] | undefined>;

export const SORTS = [
  { value: "popular", label: "Popularity" },
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "discount", label: "Highest discount" },
] as const;

const PAGE_SIZE = 24;

function arr(v: string | string[] | undefined) {
  if (!v) return [];
  return (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean);
}

export type Facet = { key: string; label: string; options: { value: string; count: number }[] };

/**
 * Loads products for a listing. The base set is fetched with lightweight
 * fields, filtered/sorted in memory (this keeps discount and attribute
 * filtering exact), then the visible page is loaded with full card data.
 * Comfortable for catalogues up to tens of thousands of products.
 */
export async function loadListing(base: Prisma.ProductWhereInput, params: ListingParams, attributeGroup?: string) {
  await expireSales();
  const rows = await db.product.findMany({
    where: { ...activeProduct, ...base },
    select: {
      id: true,
      price: true,
      mrp: true,
      stock: true,
      color: true,
      material: true,
      occasion: true,
      attributes: true,
      soldCount: true,
      viewCount: true,
      createdAt: true,
      isBestSeller: true,
      brand: { select: { name: true } },
      category: { select: { id: true, name: true } },
      variants: { where: { active: true }, select: { size: true, color: true, stock: true } },
    },
  });

  const defs = attributeGroup
    ? await db.attributeDefinition.findMany({ where: { group: attributeGroup, filterable: true }, orderBy: { sortOrder: "asc" } })
    : [];

  type Row = (typeof rows)[number];
  const sizesOf = (r: Row) => r.variants.map((v) => v.size).filter(Boolean) as string[];
  const colorsOf = (r: Row) => [r.color, ...r.variants.map((v) => v.color)].filter(Boolean) as string[];
  const inStock = (r: Row) => (r.variants.length ? r.variants.some((v) => v.stock > 0) : r.stock > 0);
  const attrVal = (r: Row, key: string) => {
    const v = (r.attributes as Record<string, unknown>)?.[key];
    return Array.isArray(v) ? v.map(String) : v != null && v !== "" ? [String(v)] : [];
  };

  const f = {
    category: arr(params.category),
    brand: arr(params.brand),
    color: arr(params.color),
    size: arr(params.size),
    material: arr(params.material),
    occasion: arr(params.occasion),
    availability: arr(params.availability),
    discount: Number(arr(params.discount)[0] || 0),
    min: params.min ? Number(params.min) : undefined,
    max: params.max ? Number(params.max) : undefined,
  };
  const attrFilters = defs.map((d) => ({ key: d.key, values: arr(params[`a_${d.key}`]) })).filter((a) => a.values.length);

  const matches = (r: Row, skip?: string) =>
    (skip === "category" || !f.category.length || f.category.includes(r.category.id)) &&
    (skip === "brand" || !f.brand.length || (r.brand && f.brand.includes(r.brand.name))) &&
    (skip === "color" || !f.color.length || colorsOf(r).some((c) => f.color.includes(c))) &&
    (skip === "size" || !f.size.length || sizesOf(r).some((s) => f.size.includes(s))) &&
    (skip === "material" || !f.material.length || (r.material && f.material.includes(r.material))) &&
    (skip === "occasion" || !f.occasion.length || (r.occasion && f.occasion.includes(r.occasion))) &&
    (skip === "availability" || !f.availability.includes("in-stock") || inStock(r)) &&
    (skip === "discount" || !f.discount || discountPercent(r.mrp, r.price) >= f.discount) &&
    (f.min == null || isNaN(f.min) || r.price >= f.min) &&
    (f.max == null || isNaN(f.max) || r.price <= f.max) &&
    attrFilters.every((a) => skip === `a_${a.key}` || attrVal(r, a.key).some((v) => a.values.includes(v)));

  const facet = (key: string, label: string, values: (r: Row) => string[]): Facet | null => {
    const counts = new Map<string, number>();
    for (const r of rows) {
      if (!matches(r, key)) continue;
      for (const v of new Set(values(r))) counts.set(v, (counts.get(v) || 0) + 1);
    }
    // keep selected values visible even if they have 0 results now
    const selected = arr(params[key]);
    for (const s of selected) if (!counts.has(s)) counts.set(s, 0);
    if (counts.size < 2 && !selected.length) return null; // only show relevant filters
    return { key, label, options: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, count]) => ({ value, count })) };
  };

  const categoryFacet = (() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const r of rows) {
      if (!matches(r, "category")) continue;
      const c = counts.get(r.category.id) || { label: r.category.name, count: 0 };
      c.count++;
      counts.set(r.category.id, c);
    }
    if (counts.size < 2) return null;
    return { key: "category", label: "Category", options: [...counts.entries()].map(([value, c]) => ({ value, count: c.count, label: c.label })) };
  })();

  const facets = [
    categoryFacet,
    facet("brand", "Brand", (r) => (r.brand ? [r.brand.name] : [])),
    facet("color", "Colour", colorsOf),
    facet("size", "Size", sizesOf),
    facet("material", "Material", (r) => (r.material ? [r.material] : [])),
    facet("occasion", "Occasion", (r) => (r.occasion ? [r.occasion] : [])),
    ...defs.map((d) => facet(`a_${d.key}`, d.label, (r) => attrVal(r, d.key))),
  ].filter(Boolean) as (Facet & { options: { value: string; count: number; label?: string }[] })[];

  const filtered = rows.filter((r) => matches(r));
  const sort = (Array.isArray(params.sort) ? params.sort[0] : params.sort) || "popular";
  filtered.sort((a, b) => {
    switch (sort) {
      case "newest":
        return b.createdAt.getTime() - a.createdAt.getTime();
      case "price-asc":
        return a.price - b.price;
      case "price-desc":
        return b.price - a.price;
      case "discount":
        return discountPercent(b.mrp, b.price) - discountPercent(a.mrp, a.price);
      default:
        return Number(b.isBestSeller) - Number(a.isBestSeller) || b.soldCount - a.soldCount || b.viewCount - a.viewCount;
    }
  });

  const prices = rows.map((r) => r.price);
  const page = Math.max(1, Number(params.page) || 1);
  const pageIds = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => r.id);
  const products = await db.product.findMany({ where: { id: { in: pageIds } }, select: productCardSelect });
  const order = new Map(pageIds.map((id, i) => [id, i]));
  products.sort((a, b) => order.get(a.id)! - order.get(b.id)!);

  return {
    products,
    total: filtered.length,
    page,
    pageCount: Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)),
    facets,
    priceRange: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    sort,
    hasDiscounts: rows.some((r) => discountPercent(r.mrp, r.price) >= 10),
  };
}

export function searchWhere(q: string): Prisma.ProductWhereInput {
  const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  return {
    AND: terms.map((t) => ({
      OR: [
        { name: { contains: t, mode: "insensitive" } },
        { sku: { contains: t, mode: "insensitive" } },
        { brand: { name: { contains: t, mode: "insensitive" } } },
        { category: { name: { contains: t, mode: "insensitive" } } },
        { category: { parent: { name: { contains: t, mode: "insensitive" } } } },
        { tags: { has: t.toLowerCase() } },
        { color: { contains: t, mode: "insensitive" } },
        { material: { contains: t, mode: "insensitive" } },
      ],
    })),
  };
}
