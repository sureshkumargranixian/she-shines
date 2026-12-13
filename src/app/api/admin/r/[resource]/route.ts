import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { getResource } from "@/lib/admin/resources";
import { buildData, delegate, serialise, setCollectionProducts } from "@/lib/admin/resource-server";

type Ctx = { params: Promise<{ resource: string }> };
const PAGE = 50;

export const GET = handler(async (req: Request, { params }: Ctx) => {
  const res = getResource((await params).resource);
  if (!res) return fail(404, "Unknown section");
  await requireAdminApi(res.permission);
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const where: Record<string, unknown> = { ...(res.where || {}) };
  for (const f of res.filters || []) {
    const v = url.searchParams.get(f.name);
    if (v && f.options.some((o) => o.value === v)) where[f.name] = v;
  }
  if (q) where.OR = res.searchFields.map((f) => ({ [f]: { contains: q, mode: "insensitive" } }));
  const d = delegate(res.model);
  const take = res.sortable ? 500 : PAGE;
  const [rows, total] = await Promise.all([
    d.findMany({ where, orderBy: res.orderBy, include: res.include, take, skip: res.sortable ? 0 : (page - 1) * PAGE }),
    d.count({ where }),
  ]);
  return ok({ rows: rows.map(serialise), total, page, pageSize: take });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const res = getResource((await params).resource);
  if (!res || res.canCreate === false) return fail(404, "Unknown section");
  const admin = await requireAdminApi(res.permission);
  const { data, collectionProducts } = await buildData(res, await readJson(req), "create");
  const row = await delegate(res.model).create({ data });
  if (res.model === "collection") await setCollectionProducts(row.id, collectionProducts);
  await audit(admin.id, "create", res.key, row.id, String(data.name || data.title || data.label || data.code || data.term || ""));
  return ok({ row: serialise(row) });
});
