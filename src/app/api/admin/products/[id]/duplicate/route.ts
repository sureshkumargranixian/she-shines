import { ok, handler } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { duplicateProduct } from "@/lib/admin/products";

export const POST = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdminApi("catalog");
  const copy = await duplicateProduct((await params).id);
  await audit(admin.id, "duplicate", "product", copy.id, copy.name);
  return ok({ id: copy.id });
});
