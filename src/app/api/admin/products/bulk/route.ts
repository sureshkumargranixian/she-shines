import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";

const Body = z.object({
  ids: z.array(z.string()).min(1).max(500),
  action: z.enum(["ACTIVE", "DRAFT", "ARCHIVED", "feature", "unfeature", "bestseller", "unbestseller", "new", "unnew", "trending", "untrending"]),
});

export const POST = handler(async (req: Request) => {
  const admin = await requireAdminApi("catalog");
  const { ids, action } = Body.parse(await readJson(req));
  let data: Record<string, unknown>;
  switch (action) {
    case "ACTIVE": {
      // only products with images can go live
      const noImg = await db.product.count({ where: { id: { in: ids }, images: { none: {} } } });
      data = { status: "ACTIVE" };
      const res = await db.product.updateMany({ where: { id: { in: ids }, images: { some: {} } }, data });
      await audit(admin.id, "bulk", "product", undefined, `${action} ×${res.count}`);
      return ok({ count: res.count, skipped: noImg });
    }
    case "DRAFT":
    case "ARCHIVED":
      data = { status: action };
      break;
    default: {
      const on = !action.startsWith("un");
      const key = action.replace(/^un/, "");
      const field = { feature: "isFeatured", bestseller: "isBestSeller", new: "isNewArrival", trending: "isTrending" }[key]!;
      data = { [field]: on };
    }
  }
  const res = await db.product.updateMany({ where: { id: { in: ids } }, data });
  await audit(admin.id, "bulk", "product", undefined, `${action} ×${res.count}`);
  return ok({ count: res.count, skipped: 0 });
});
