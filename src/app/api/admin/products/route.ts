import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { saveProduct } from "@/lib/admin/products";

export const POST = handler(async (req: Request) => {
  const admin = await requireAdminApi("catalog");
  const product = await saveProduct(await readJson(req));
  await audit(admin.id, "create", "product", product.id, product.name);
  return ok({ id: product.id, slug: product.slug });
});
