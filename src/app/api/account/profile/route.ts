import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";

export const PATCH = handler(async (req: Request) => {
  const c = await requireCustomer();
  const b = z.object({ name: z.string().trim().min(2).max(80).optional(), email: z.string().trim().email("Enter a valid email").max(120).optional().or(z.literal("")) }).parse(await readJson(req));
  await db.customer.update({ where: { id: c.id }, data: { ...(b.name ? { name: b.name } : {}), ...(b.email !== undefined ? { email: b.email || null } : {}) } });
  return ok();
});
