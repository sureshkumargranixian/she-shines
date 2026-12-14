import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";
import { slugify } from "@/lib/utils";
import type { Field, Resource } from "./resources";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function delegate(model: string): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = (db as any)[model];
  if (!d) throw new HttpError(500, "Unknown model");
  return d;
}

const safeUrl = z
  .string()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//i.test(v), "Must start with / or https://");

function fieldSchema(f: Field): z.ZodTypeAny | null {
  switch (f.type) {
    case "readonly":
      return null;
    case "text":
    case "textarea":
    case "richtext": {
      let s = z.string().trim().max(f.max ?? (f.type === "text" ? 300 : 20000));
      if (f.required) s = s.min(1, `${f.label} is required`);
      return f.required ? s : s.optional().nullable();
    }
    case "slug":
      return z.string().trim().max(120).optional().nullable();
    case "password":
      return z.string().max(200).optional().nullable();
    case "color":
      return z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Colour must be a hex value like #231C20").optional().nullable();
    case "image":
      return f.required ? safeUrl.refine((v) => v.length > 0, `${f.label} is required`) : safeUrl.optional().nullable();
    case "percent": {
      const n = z.coerce.number().min(0, `${f.label} can't be negative`).max(f.max ?? 100, `${f.label} can't exceed ${f.max ?? 100}%`);
      return f.required ? n : z.union([n, z.null(), z.literal("")]).optional();
    }
    case "number":
    case "money": {
      const n = z.coerce.number().int("Whole numbers only").min(f.min ?? 0, `${f.label} can't be negative`).max(10_000_000);
      return f.required ? n : z.union([n, z.null(), z.literal("")]).optional();
    }
    case "boolean":
      return z.coerce.boolean().optional();
    case "select": {
      const vals = (f.options || []).map((o) => o.value);
      const e = z.string().refine((v) => vals.includes(v), `Choose a valid ${f.label.toLowerCase()}`);
      return f.required ? e : e.optional().nullable();
    }
    case "multiselect": {
      const vals = (f.options || []).map((o) => o.value);
      return z.array(z.string().refine((v) => vals.includes(v))).optional();
    }
    case "relation":
      return f.required ? z.string().min(1, `${f.label} is required`) : z.string().optional().nullable();
    case "multirelation":
    case "tags":
      return z.array(z.string().trim().max(200)).max(500).optional();
    case "datetime":
      return z
        .union([z.string(), z.null()])
        .optional()
        .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid date");
  }
}

/** Validates input for a resource and maps it to Prisma data. */
export async function buildData(res: Resource, input: Record<string, unknown>, mode: "create" | "update", id?: string) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of res.fields) {
    const s = fieldSchema(f);
    if (s) shape[f.name] = mode === "update" ? s.optional() : s;
  }
  const parsed = z.object(shape).parse(input) as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  let collectionProducts: string[] | undefined;

  for (const f of res.fields) {
    if (!(f.name in parsed) && !(f.type === "slug" && mode === "create")) {
      if (mode === "create" && f.default !== undefined && f.type !== "readonly") data[f.name] = f.default;
      continue;
    }
    let v = parsed[f.name];
    switch (f.type) {
      case "number":
      case "money":
      case "percent":
        v = v === "" || v === null || v === undefined ? null : Number(v);
        break;
      case "datetime":
        v = v ? new Date(v as string) : null;
        break;
      case "slug": {
        const src = (parsed[f.from || "name"] as string) || "";
        v = slugify(((v as string) || src).trim());
        if (res.key === "attributes") v = String(v).replace(/-/g, "_");
        if (!v) throw new HttpError(400, `${f.label} is required`);
        break;
      }
      case "text":
      case "textarea":
        if (v === "") v = f.required ? v : null;
        break;
      case "image":
      case "relation":
      case "select":
        if (v === "") v = null;
        break;
      case "password":
        if (!v) continue;
        if (String(v).length < 10) throw new HttpError(400, "Password must be at least 10 characters");
        data.passwordHash = await bcrypt.hash(String(v), 12);
        continue;
      case "multirelation":
        if (res.model === "collection" && f.name === "productIds") {
          collectionProducts = v as string[];
          continue;
        }
        break;
    }
    data[f.name] = v;
  }

  // Resource-specific rules
  if (res.key === "coupons" && typeof data.code === "string") {
    data.code = data.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!data.code) throw new HttpError(400, "Coupon code must contain letters or numbers");
    if (data.type === "PERCENT" && typeof data.value === "number" && data.value > 90) throw new HttpError(400, "Percentage can't exceed 90%");
  }
  if (res.key === "delivery-zones" && data.pincodePrefix !== undefined && !/^\d{1,6}$/.test(String(data.pincodePrefix)))
    throw new HttpError(400, "PIN code prefix must be 1–6 digits");
  if (res.key === "admin-users") {
    if (typeof data.email === "string") {
      data.email = data.email.toLowerCase();
      if (!z.email().safeParse(data.email).success) throw new HttpError(400, "Enter a valid email address");
    }
    if (mode === "create" && !data.passwordHash) throw new HttpError(400, "Set a password for the new admin user");
    if (mode === "update" && id) await guardLastOwner(id, data);
  }
  if (res.key === "subcategories" && data.parentId && id && data.parentId === id) throw new HttpError(400, "A category can't be its own parent");
  if (res.key === "price-collections" && typeof data.maxPrice === "number" && typeof data.minPrice === "number" && data.maxPrice < data.minPrice)
    throw new HttpError(400, "Maximum price must be greater than the minimum");
  if (mode === "create" && res.createDefaults) Object.assign(data, res.createDefaults);
  if (mode === "create" && res.sortable) {
    const last = await delegate(res.model).findFirst({ where: res.where, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    data.sortOrder = (last?.sortOrder ?? -1) + 1;
  }
  return { data, collectionProducts };
}

async function guardLastOwner(id: string, data: Record<string, unknown>) {
  const target = await db.adminUser.findUnique({ where: { id } });
  if (!target || target.role !== "SUPER_ADMIN") return;
  const demoting = (data.role && data.role !== "SUPER_ADMIN") || data.active === false;
  if (!demoting) return;
  const owners = await db.adminUser.count({ where: { role: "SUPER_ADMIN", active: true } });
  if (owners <= 1) throw new HttpError(400, "Keep at least one active owner account");
}

export async function setCollectionProducts(collectionId: string, ids: string[] | undefined) {
  if (!ids) return;
  const unique = [...new Set(ids)].slice(0, 200);
  await db.$transaction([
    db.collectionProduct.deleteMany({ where: { collectionId } }),
    db.collectionProduct.createMany({ data: unique.map((productId, i) => ({ collectionId, productId, sortOrder: i })), skipDuplicates: true }),
  ]);
}

/** After a review changes, recompute the product's public rating (demo reviews excluded from SEO only). */
export async function recomputeRating(productId: string) {
  const agg = await db.review.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: true });
  await db.product.update({ where: { id: productId }, data: { ratingAvg: Math.round((agg._avg.rating || 0) * 10) / 10, ratingCount: agg._count } });
}

/** Removes non-serialisable / secret fields before sending a record to the browser. */
export function serialise(row: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...row };
  delete out.passwordHash;
  delete out.failedLogins;
  delete out.lockedUntil;
  return JSON.parse(JSON.stringify(out));
}
