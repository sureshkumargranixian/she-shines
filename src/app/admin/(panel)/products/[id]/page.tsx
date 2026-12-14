import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";
import type { ProductValue } from "@/lib/admin/product-types";
import { productFormData } from "@/lib/admin/product-form-data";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("catalog");
  const { id } = await params;
  const p = await db.product.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: "asc" } }, variants: { where: { NOT: { sku: { endsWith: "-RETIRED" } } }, orderBy: { sortOrder: "asc" } } },
  });
  if (!p) notFound();
  const data = await productFormData();
  const initial: ProductValue = {
    id: p.id, name: p.name, slug: p.slug, sku: p.sku, shortDescription: p.shortDescription || "", description: p.description, categoryId: p.categoryId, brandId: p.brandId || "",
    mrp: p.mrp, price: p.price, stock: p.stock, lowStockAt: p.lowStockAt, weightGrams: p.weightGrams, lengthCm: p.lengthCm, widthCm: p.widthCm, heightCm: p.heightCm,
    color: p.color || "", material: p.material || "", occasion: p.occasion || "", tags: p.tags, attributes: (p.attributes as Record<string, unknown>) || {},
    status: p.status, isFeatured: p.isFeatured, isBestSeller: p.isBestSeller, isNewArrival: p.isNewArrival, isTrending: p.isTrending, codAvailable: p.codAvailable, returnable: p.returnable,
    seoTitle: p.seoTitle || "", seoDescription: p.seoDescription || "",
    images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
    variants: p.variants.map((v) => ({ id: v.id, sku: v.sku, size: v.size, color: v.color, shade: v.shade, price: v.price, mrp: v.mrp, stock: v.stock, active: v.active })),
    boughtTogether: p.boughtTogether,
    gstRate: p.gstRate, hsnCode: p.hsnCode || "", priceIncludesGst: p.priceIncludesGst,
    saleEndsAt: p.saleEndsAt && p.saleEndsAt > new Date() ? p.saleEndsAt.toISOString() : "", priceAfterSale: p.saleEndsAt && p.saleEndsAt > new Date() ? p.priceAfterSale : null,
  };
  return (
    <>
      <PageHeader
        title={p.name}
        description={`SKU ${p.sku} · ${p.soldCount} sold · ${p.viewCount} views · updated ${formatDate(p.updatedAt, true)}`}
        back={{ href: "/admin/products", label: "Products" }}
        actions={<StatusBadge status={p.status} />}
      />
      <ProductForm key={p.updatedAt.toISOString()} initial={initial} {...data} />
    </>
  );
}
