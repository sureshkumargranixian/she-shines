import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";

export const POST = handler(async (req: Request) => {
  const c = await requireCustomer();
  const b = z.object({ pincode: z.string().regex(/^[1-9]\d{5}$/).optional(), city: z.string().max(80).optional() }).parse(await readJson(req));
  await db.customer.update({ where: { id: c.id }, data: { pincode: b.pincode ?? c.pincode, city: b.city ?? c.city } });
  return ok();
});
