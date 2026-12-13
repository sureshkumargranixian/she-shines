import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";

export const PATCH = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdminApi("customers");
  const { id } = await params;
  const { status } = z.object({ status: z.enum(["ACTIVE", "BLOCKED"]) }).parse(await readJson(req));
  const c = await db.customer.update({ where: { id }, data: { status } });
  await audit(admin.id, status === "BLOCKED" ? "block" : "unblock", "customer", id, c.phone.slice(-4));
  return ok();
});
