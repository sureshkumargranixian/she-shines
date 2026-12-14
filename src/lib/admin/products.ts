import { getSettings } from "@/lib/settings";
import { resolveGst } from "@/lib/tax";
import { splitInclusive } from "@/lib/pricing";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";
import { slugify } from "@/lib/utils";
import { cleanHtml } from "@/lib/sanitize";

const imgUrl = z.string().max(500).refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "Invalid image URL");
const optInt = z.union([z.coerce.number().int().min(0).max(10_000_000), z.null(), z.literal("")]).optional().transform((v) => (v === "" || v === undefined ? null : v));
const optFloat = z.union([z.coerce.number().min(0).max(100000), z.null(), z.literal("")]).optional().transform((v) => (v === "" || v === undefined ? null : v));
const optStr = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

export const VariantInput = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(1, "Each variant needs a SKU").max(60),
  size: optStr(20),
  color: optStr(40),
  shade: optStr(40),
  price: optInt,
  mrp: optInt,
  stock: z.coerce.number().int().min(0).max(1_000_000),
  active: z.boolean().default(true),
});

export const ProductInput = z
  .object({
    name: z.string().trim().min(2, "Product name is required").max(160),
    slug: optStr(160),
    sku: z.string().trim().min(1, "SKU is required").max(60),
    shortDescription: optStr(300),
    description: z.string().max(20000).default(""),
    categoryId: z.string().min(1, "Choose a category"),
    brandId: optStr(40),
    mrp: z.coerce.number().int().min(1, "MRP must be at least ₹1").max(10_000_000),
    price: z.coerce.number().int().min(1, "Selling price must be at least ₹1").max(10_000_000),
    stock: z.coerce.number().int().min(0).max(1_000_000).default(0),
    lowStockAt: z.coerce.number().int().min(0).max(10000).default(5),
    weightGrams: optInt,
    lengthCm: optFloat,
    widthCm: optFloat,
    heightCm: optFloat,
    color: optStr(60),
    material: optStr(80),
    occasion: optStr(80),
    tags: z.array(z.string().trim().max(40)).max(30).default([]),
    attributes: z.record(z.string(), z.union([z.string().max(5000), z.array(z.string().max(200)).max(50), z.boolean(), z.number()])).default({}),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    isFeatured: z.boolean().default(false),
    isBestSeller: z.boolean().default(false),
    isNewArrival: z.boolean().default(false),
    isTrending: z.boolean().default(false),
    codAvailable: z.boolean().default(true),
    returnable: z.boolean().default(true),
    seoTitle: optStr(70),
    seoDescription: optStr(170),
    images: z.array(z.object({ url: imgUrl, alt: optStr(160) })).max(5, "Up to 5 images per product").default([]),
    variants: z.array(VariantInput).max(60).default([]),
    boughtTogether: z.array(z.string()).max(6).default([]),
    gstRate: z.union([z.coerce.number().min(0).max(40), z.null(), z.literal("")]).transform((v) => (v === "" ? null : v)).default(null),
    hsnCode: z.string().trim().regex(/^(\d{4,8})?$/, "HSN code: 4 to 8 digits").optional().nullable().transform((v) => v || null),
    priceIncludesGst: z.boolean().default(true),
    saleEndsAt: z.union([z.coerce.date(), z.null(), z.literal("")]).transform((v) => (v === "" ? null : v)).default(null),
    priceAfterSale: optInt,
  })
  .refine((p) => p.price <= p.mrp, { message: "Selling price can't be higher than MRP", path: ["price"] })
  .refine((p) => !p.saleEndsAt || (p.priceAfterSale != null && p.priceAfterSale > p.price && p.priceAfterSale <= p.mrp), {
    message: "Offer: the price after the offer ends must be higher than today's price and not above MRP",
    path: ["priceAfterSale"],
  })
  .refine((p) => !p.saleEndsAt || p.saleEndsAt.getTime() > Date.now(), { message: "Offer end time must be in the future", path: ["saleEndsAt"] });

export type ProductInputT = z.infer<typeof ProductInput>;

async function uniqueSlug(base: string, excludeId?: string) {
  let slug = slugify(base) || "product";
  for (let i = 2; ; i++) {
    const hit = await db.product.findFirst({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!hit) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

export async function saveProduct(input: unknown, id?: string) {
  const p = ProductInput.parse(input);
  if (p.status === "ACTIVE" && !p.images.length) throw new HttpError(400, "Add at least one image before publishing the product");
  const cat = await db.category.findUnique({ where: { id: p.categoryId }, select: { id: true } });
  if (!cat) throw new HttpError(400, "Choose a valid category");
  const skus = p.variants.map((v) => v.sku.toUpperCase());
  if (new Set(skus).size !== skus.length) throw new HttpError(400, "Variant SKUs must be different from each other");
  for (const v of p.variants) {
    if (v.price && v.mrp && v.price > v.mrp) throw new HttpError(400, `Variant ${v.sku}: price can't be higher than MRP`);
    if (!v.size && !v.color && !v.shade) throw new HttpError(400, `Variant ${v.sku}: set a size, colour or shade`);
  }
  const activeVariants = p.variants.filter((v) => v.active);
  const stock = p.variants.length ? activeVariants.reduce((s, v) => s + v.stock, 0) : p.stock;
  const slug = await uniqueSlug(p.slug || p.name, id);

  const attributes: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p.attributes)) {
    if (v === "" || (Array.isArray(v) && !v.length)) continue;
    attributes[k.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 40)] = v;
  }

  const data = {
    name: p.name,
    slug,
    sku: p.sku.toUpperCase(),
    shortDescription: p.shortDescription,
    description: cleanHtml(p.description || ""),
    categoryId: p.categoryId,
    brandId: p.brandId,
    mrp: p.mrp,
    price: p.price,
    stock,
    lowStockAt: p.lowStockAt,
    weightGrams: p.weightGrams,
    lengthCm: p.lengthCm,
    widthCm: p.widthCm,
    heightCm: p.heightCm,
    color: p.color,
    material: p.material,
    occasion: p.occasion,
    tags: [...new Set(p.tags.filter(Boolean))],
    attributes: attributes as Prisma.InputJsonObject,
    status: p.status,
    isFeatured: p.isFeatured,
    isBestSeller: p.isBestSeller,
    isNewArrival: p.isNewArrival,
    isTrending: p.isTrending,
    codAvailable: p.codAvailable,
    returnable: p.returnable,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    boughtTogether: p.boughtTogether.filter((b) => b !== id),
    gstRate: p.gstRate,
    hsnCode: p.hsnCode,
    priceIncludesGst: p.priceIncludesGst,
    saleEndsAt: p.saleEndsAt,
    priceAfterSale: p.saleEndsAt ? p.priceAfterSale : null,
  };

  return db.$transaction(async (tx) => {
    const product = id ? await tx.product.update({ where: { id }, data }) : await tx.product.create({ data });
    await tx.productImage.deleteMany({ where: { productId: product.id } });
    if (p.images.length)
      await tx.productImage.createMany({ data: p.images.map((im, i) => ({ productId: product.id, url: im.url, alt: im.alt || p.name, sortOrder: i })) });

    const existing = await tx.productVariant.findMany({ where: { productId: product.id }, select: { id: true } });
    const keep = new Set(p.variants.map((v) => v.id).filter(Boolean));
    for (const old of existing) {
      if (keep.has(old.id)) continue;
      const used = await tx.orderItem.count({ where: { variantId: old.id } });
      if (used) await tx.productVariant.update({ where: { id: old.id }, data: { active: false, sku: `${old.id}-RETIRED` } });
      else await tx.productVariant.delete({ where: { id: old.id } });
    }
    for (const [i, v] of p.variants.entries()) {
      const vd = { sku: v.sku.toUpperCase(), size: v.size, color: v.color, shade: v.shade, price: v.price, mrp: v.mrp, stock: v.stock, active: v.active, sortOrder: i };
      if (v.id && existing.some((e) => e.id === v.id)) await tx.productVariant.update({ where: { id: v.id }, data: vd });
      else await tx.productVariant.create({ data: { ...vd, productId: product.id } });
    }
    return product;
  });
}

export async function duplicateProduct(id: string) {
  const p = await db.product.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: "asc" } }, variants: { orderBy: { sortOrder: "asc" } } } });
  if (!p) throw new HttpError(404, "Product not found");
  const suffix = Date.now().toString(36).slice(-4).toUpperCase();
  return db.product.create({
    data: {
      ...Object.fromEntries(
        Object.entries(p).filter(([k]) => !["id", "images", "variants", "createdAt", "updatedAt", "soldCount", "viewCount", "ratingAvg", "ratingCount"].includes(k)),
      ),
      attributes: p.attributes as Prisma.InputJsonValue,
      name: `${p.name} (copy)`,
      slug: await uniqueSlug(`${p.name}-copy`),
      sku: `${p.sku}-C${suffix}`,
      status: "DRAFT",
      images: { create: p.images.map((i) => ({ url: i.url, alt: i.alt, sortOrder: i.sortOrder })) },
      variants: { create: p.variants.filter((v) => !v.sku.endsWith("-RETIRED")).map((v) => ({ sku: `${v.sku}-C${suffix}`, size: v.size, color: v.color, shade: v.shade, price: v.price, mrp: v.mrp, stock: 0, active: v.active, sortOrder: v.sortOrder })) },
    } as Prisma.ProductUncheckedCreateInput,
  });
}

// ─── CSV / Excel ───────────────────────────────────────────────────

export const EXPORT_COLUMNS = [
  "sku", "name", "category", "subcategory", "brand", "mrp", "price", "gstRate", "hsnCode", "priceBeforeGst", "gstAmount", "stock", "status", "color", "material", "occasion", "tags",
  "shortDescription", "description", "isFeatured", "isBestSeller", "isNewArrival", "isTrending", "weightGrams", "image1", "image2", "image3", "image4", "image5", "variants",
] as const;

export async function exportRows() {
  const products = await db.product.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      category: { select: { name: true, gstRate: true, hsnCode: true, parent: { select: { name: true, gstRate: true, hsnCode: true } } } },
      brand: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { active: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  const settings = await getSettings();
  return products.map((p) => {
    const tax = resolveGst(p, settings);
    const split = splitInclusive(p.price, tax.rate);
    const row: Record<string, string | number> = {
      sku: p.sku,
      name: p.name,
      category: p.category.parent?.name || p.category.name,
      subcategory: p.category.parent ? p.category.name : "",
      brand: p.brand?.name || "",
      mrp: p.mrp,
      price: p.price,
      gstRate: p.gstRate ?? "",
      hsnCode: p.hsnCode || "",
      priceBeforeGst: split.taxable,
      gstAmount: split.gst,
      stock: p.stock,
      status: p.status,
      color: p.color || "",
      material: p.material || "",
      occasion: p.occasion || "",
      tags: p.tags.join("|"),
      shortDescription: p.shortDescription || "",
      description: p.description,
      isFeatured: p.isFeatured ? "yes" : "no",
      isBestSeller: p.isBestSeller ? "yes" : "no",
      isNewArrival: p.isNewArrival ? "yes" : "no",
      isTrending: p.isTrending ? "yes" : "no",
      weightGrams: p.weightGrams ?? "",
      variants: p.variants.map((v) => `${v.sku}:${v.size || v.shade || v.color}:${v.stock}`).join("|"),
    };
    for (let i = 0; i < 5; i++) row[`image${i + 1}`] = p.images[i]?.url || "";
    return row;
  });
}

const yes = (v: unknown) => ["yes", "true", "1", "y"].includes(String(v ?? "").trim().toLowerCase());

/**
 * Imports rows (from CSV or Excel). Matches existing products by SKU and updates them,
 * otherwise creates new products (as drafts unless status=ACTIVE and an image is present).
 */
export async function importRows(rows: Record<string, unknown>[]) {
  const cats = await db.category.findMany({ select: { id: true, name: true, slug: true, parentId: true } });
  const brands = await db.brand.findMany({ select: { id: true, name: true } });
  const result = { created: 0, updated: 0, errors: [] as { row: number; sku: string; error: string }[] };
  const findCat = (name: string, parentId: string | null) =>
    cats.find((c) => (c.name.toLowerCase() === name.toLowerCase() || c.slug === slugify(name)) && (parentId === undefined || c.parentId === parentId));

  for (const [i, raw] of rows.entries()) {
    const r = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.trim(), typeof v === "string" ? v.trim() : v]));
    const sku = String(r.sku || "").toUpperCase();
    try {
      if (!sku) throw new Error("Missing SKU");
      const parent = findCat(String(r.category || ""), null);
      if (!parent) throw new Error(`Unknown category “${r.category}”`);
      const sub = r.subcategory ? findCat(String(r.subcategory), parent.id) : null;
      if (r.subcategory && !sub) throw new Error(`Unknown subcategory “${r.subcategory}” in ${parent.name}`);
      const brand = r.brand ? brands.find((b) => b.name.toLowerCase() === String(r.brand).toLowerCase()) : null;
      const existing = await db.product.findUnique({
        where: { sku },
        include: { images: { orderBy: { sortOrder: "asc" } }, variants: { orderBy: { sortOrder: "asc" } } },
      });
      const images = [1, 2, 3, 4, 5].map((n) => String(r[`image${n}`] || "")).filter(Boolean).map((url) => ({ url, alt: null }));
      const variantSpecs = String(r.variants || "").split("|").map((s) => s.trim()).filter(Boolean);
      const variants = variantSpecs.map((spec) => {
        const [vsku, label, stock] = spec.split(":");
        const prev = existing?.variants.find((v) => v.sku === (vsku || "").toUpperCase());
        const isShade = parent.slug.includes("makeup");
        return { id: prev?.id, sku: vsku, size: isShade ? null : label, shade: isShade ? label : null, color: null, price: prev?.price ?? null, mrp: prev?.mrp ?? null, stock: Number(stock) || 0, active: true };
      });
      const input = {
        name: r.name || existing?.name,
        sku,
        slug: existing?.slug,
        shortDescription: r.shortDescription ?? existing?.shortDescription,
        description: r.description ?? existing?.description ?? "",
        categoryId: (sub || parent).id,
        brandId: brand?.id ?? existing?.brandId ?? null,
        mrp: r.mrp ?? existing?.mrp,
        price: r.price ?? existing?.price,
        stock: r.stock ?? existing?.stock ?? 0,
        lowStockAt: existing?.lowStockAt ?? 5,
        weightGrams: r.weightGrams ?? existing?.weightGrams ?? null,
        lengthCm: existing?.lengthCm ?? null,
        widthCm: existing?.widthCm ?? null,
        heightCm: existing?.heightCm ?? null,
        color: r.color ?? existing?.color,
        material: r.material ?? existing?.material,
        occasion: r.occasion ?? existing?.occasion,
        tags: r.tags !== undefined ? String(r.tags).split("|").map((t) => t.trim()).filter(Boolean) : existing?.tags || [],
        attributes: (existing?.attributes as Record<string, string>) || {},
        status: ["ACTIVE", "DRAFT", "ARCHIVED"].includes(String(r.status).toUpperCase()) ? String(r.status).toUpperCase() : existing?.status || "DRAFT",
        isFeatured: r.isFeatured !== undefined ? yes(r.isFeatured) : !!existing?.isFeatured,
        isBestSeller: r.isBestSeller !== undefined ? yes(r.isBestSeller) : !!existing?.isBestSeller,
        isNewArrival: r.isNewArrival !== undefined ? yes(r.isNewArrival) : !!existing?.isNewArrival,
        isTrending: r.isTrending !== undefined ? yes(r.isTrending) : !!existing?.isTrending,
        codAvailable: existing?.codAvailable ?? true,
        returnable: existing?.returnable ?? true,
        seoTitle: existing?.seoTitle,
        seoDescription: existing?.seoDescription,
        images: images.length ? images : existing?.images.map((im) => ({ url: im.url, alt: im.alt })) || [],
        variants: variantSpecs.length ? variants : existing?.variants.filter((v) => !v.sku.endsWith("-RETIRED")).map((v) => ({ ...v })) || [],
        boughtTogether: existing?.boughtTogether || [],
        gstRate: r.gstRate !== undefined && r.gstRate !== "" ? Number(r.gstRate) : existing?.gstRate ?? null,
        hsnCode: r.hsnCode !== undefined ? String(r.hsnCode) : existing?.hsnCode ?? null,
        priceIncludesGst: existing?.priceIncludesGst ?? true,
        saleEndsAt: existing?.saleEndsAt && existing.saleEndsAt > new Date() ? existing.saleEndsAt : null,
        priceAfterSale: existing?.priceAfterSale ?? null,
      };
      if (input.status === "ACTIVE" && !input.images.length) input.status = "DRAFT";
      await saveProduct(input, existing?.id);
      if (existing) result.updated++;
      else result.created++;
    } catch (e) {
      const msg = e instanceof z.ZodError ? e.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ") : (e as Error).message;
      result.errors.push({ row: i + 2, sku, error: msg.slice(0, 200) });
    }
  }
  return result;
}
