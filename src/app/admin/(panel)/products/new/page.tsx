import { requireAdminPage } from "@/lib/auth/admin";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";
import { EMPTY_PRODUCT } from "@/lib/admin/product-types";
import { productFormData } from "@/lib/admin/product-form-data";

export const metadata = { title: "Add product" };

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  await requireAdminPage("catalog");
  const data = await productFormData();
  const { category } = await searchParams;
  return (
    <>
      <PageHeader title="Add product" back={{ href: "/admin/products", label: "Products" }} />
      <ProductForm initial={{ ...EMPTY_PRODUCT, priceIncludesGst: data.tax.newProductsPriceIncludesGst, categoryId: category && data.categories.some((c) => c.id === category) ? category : "" }} {...data} />
    </>
  );
}
