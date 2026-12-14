import { resolveGst } from "@/lib/tax";
import { getSettings } from "@/lib/settings";
import NextLink from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { PageHeader, Pager } from "@/components/admin/ui";
import { ProductsTable, ProductFilters, ImportExport } from "@/components/admin/ProductsTable";

export const metadata = { title: "Products" };
const PAGE = 30;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdminPage("catalog");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ProductWhereInput = {};
  const and: Prisma.ProductWhereInput[] = [];
  if (sp.category) and.push({ OR: [{ categoryId: sp.category }, { category: { parentId: sp.category } }] });
  if (sp.q) and.push({ OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { sku: { contains: sp.q, mode: "insensitive" } }, { brand: { name: { contains: sp.q, mode: "insensitive" } } }] });
  if (and.length) where.AND = and;
  if (["ACTIVE", "DRAFT", "ARCHIVED"].includes(sp.status)) where.status = sp.status as "ACTIVE";
  if (sp.flag === "featured") where.isFeatured = true;
  if (sp.flag === "bestseller") where.isBestSeller = true;
  if (sp.flag === "new") where.isNewArrival = true;
  if (sp.flag === "trending") where.isTrending = true;
  if (sp.stock === "out") where.stock = 0;
  if (sp.stock === "low") where.stock = { gt: 0, lte: 5 };
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sp.sort === "name" ? { name: "asc" } : sp.sort === "price" ? { price: "asc" } : sp.sort === "stock" ? { stock: "asc" } : sp.sort === "sold" ? { soldCount: "desc" } : { createdAt: "desc" };

  const settings = await getSettings();
  const [rows, total, categories] = await Promise.all([
    db.product.findMany({
      where,
      orderBy,
      take: PAGE,
      skip: (page - 1) * PAGE,
      select: {
        id: true, name: true, sku: true, slug: true, price: true, mrp: true, stock: true, status: true, isFeatured: true, isBestSeller: true, isNewArrival: true, isTrending: true, soldCount: true,
        gstRate: true, hsnCode: true, saleEndsAt: true,
        category: { select: { name: true, gstRate: true, hsnCode: true, parent: { select: { name: true, gstRate: true, hsnCode: true } } } },
        images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
        _count: { select: { variants: true } },
      },
    }),
    db.product.count({ where }),
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], select: { id: true, name: true, parentId: true, parent: { select: { name: true } } } }),
  ]);

  const qs = (p: number) => {
    const n = new URLSearchParams(sp);
    n.set("page", String(p));
    return `/admin/products?${n}`;
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Add, edit and organise everything you sell. Only Active products appear on the website."
        actions={
          <>
            <ImportExport />
            <NextLink href="/admin/products/new" className="btn-primary">
              <Plus className="size-4" /> Add product
            </NextLink>
          </>
        }
      />
      <ProductFilters categories={categories.map((c) => ({ value: c.id, label: c.parent ? `${c.parent.name} › ${c.name}` : c.name }))} />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        <ProductsTable rows={JSON.parse(JSON.stringify(rows.map((r) => ({ ...r, gst: resolveGst(r, settings).rate, offer: !!r.saleEndsAt && r.saleEndsAt > new Date() }))))} />
        <Pager page={page} total={total} pageSize={PAGE} href={qs} />
      </div>
    </>
  );
}
