import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.appUrl;
  const [products, categories, collections, pages, budgets] = await Promise.all([
    db.product.findMany({ where: { status: "ACTIVE" }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } }),
    db.collection.findMany({ where: { active: true }, select: { slug: true } }),
    db.page.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    db.priceCollection.findMany({ where: { active: true }, select: { slug: true } }),
  ]);
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/products`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/categories`, priority: 0.6 },
    { url: `${base}/offers`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/faqs`, priority: 0.3 },
    { url: `${base}/bulk-order`, priority: 0.4 },
    ...categories.map((c) => ({ url: `${base}/c/${c.slug}`, lastModified: c.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((p) => ({ url: `${base}/p/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...collections.map((c) => ({ url: `${base}/collections/${c.slug}`, priority: 0.6 })),
    ...budgets.map((c) => ({ url: `${base}/budget/${c.slug}`, priority: 0.5 })),
    ...pages.map((p) => ({ url: `${base}/pages/${p.slug}`, lastModified: p.updatedAt, priority: 0.3 })),
  ];
}
