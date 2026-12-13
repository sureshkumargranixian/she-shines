import { ok, handler } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin";
import { db } from "@/lib/db";

/** Options for relation pickers in admin forms. */
export const GET = handler(async (req: Request) => {
  await requireAdminApi("dashboard");
  const url = new URL(req.url);
  const source = url.searchParams.get("source");
  const q = (url.searchParams.get("q") || "").trim();
  const ids = (url.searchParams.get("ids") || "").split(",").filter(Boolean).slice(0, 200);
  switch (source) {
    case "categories":
    case "rootCategories": {
      const rows = await db.category.findMany({
        where: source === "rootCategories" ? { parentId: null } : {},
        orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
        select: { id: true, name: true, parentId: true, parent: { select: { name: true } } },
      });
      return ok({ options: rows.map((r) => ({ value: r.id, label: r.parent ? `${r.parent.name} › ${r.name}` : r.name })) });
    }
    case "brands": {
      const rows = await db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
      return ok({ options: rows.map((r) => ({ value: r.id, label: r.name })) });
    }
    case "collections": {
      const rows = await db.collection.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, title: true } });
      return ok({ options: rows.map((r) => ({ value: r.id, label: r.title })) });
    }
    case "products": {
      const rows = await db.product.findMany({
        where: ids.length
          ? { id: { in: ids } }
          : q
            ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] }
            : {},
        orderBy: { name: "asc" },
        take: ids.length ? 200 : 30,
        select: { id: true, name: true, sku: true, price: true, status: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } },
      });
      const options = rows.map((r) => ({ value: r.id, label: r.name, meta: `${r.sku} · ₹${r.price}${r.status !== "ACTIVE" ? " · " + r.status.toLowerCase() : ""}`, image: r.images[0]?.url }));
      if (ids.length) options.sort((a, b) => ids.indexOf(a.value) - ids.indexOf(b.value));
      return ok({ options });
    }
  }
  return ok({ options: [] });
});
