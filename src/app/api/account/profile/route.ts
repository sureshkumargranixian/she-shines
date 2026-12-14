import { rule } from "@/lib/validators";
import { checkEmail, checkName } from "@/lib/india";
import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";

export const PATCH = handler(async (req: Request) => {
  const c = await requireCustomer();
  const b = z.object({ name: rule((v) => checkName(v)).optional(), email: rule((v) => checkEmail(v, false)).optional() }).parse(await readJson(req));
  await db.customer.update({ where: { id: c.id }, data: { ...(b.name ? { name: b.name } : {}), ...(b.email !== undefined ? { email: b.email || null } : {}) } });
  return ok();
});
