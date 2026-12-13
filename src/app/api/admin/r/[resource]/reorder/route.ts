import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { getResource } from "@/lib/admin/resources";
import { delegate } from "@/lib/admin/resource-server";
import { db } from "@/lib/db";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ resource: string }> }) => {
  const res = getResource((await params).resource);
  if (!res?.sortable) return fail(404, "This list can't be reordered");
  const admin = await requireAdminApi(res.permission);
  const { ids } = z.object({ ids: z.array(z.string()).max(1000) }).parse(await readJson(req));
  const d = delegate(res.model);
  await db.$transaction(ids.map((id, i) => d.update({ where: { id }, data: { sortOrder: i } })));
  await audit(admin.id, "reorder", res.key);
  return ok();
});
