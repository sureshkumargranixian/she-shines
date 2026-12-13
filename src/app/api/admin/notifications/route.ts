import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin";
import { db } from "@/lib/db";

export const POST = handler(async (req: Request) => {
  await requireAdminApi("dashboard");
  const { id, all } = z.object({ id: z.string().optional(), all: z.boolean().optional() }).parse(await readJson(req));
  if (all) await db.notification.updateMany({ where: { read: false }, data: { read: true } });
  else if (id) await db.notification.update({ where: { id }, data: { read: true } });
  return ok();
});
