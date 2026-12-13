import { ok, handler, readJson } from "@/lib/api";
import { requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { AddressSchema } from "@/lib/validators";

export const GET = handler(async () => {
  const c = await requireCustomer();
  return ok({ addresses: await db.address.findMany({ where: { customerId: c.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }) });
});

export const POST = handler(async (req: Request) => {
  const c = await requireCustomer();
  const b = AddressSchema.parse(await readJson(req));
  const count = await db.address.count({ where: { customerId: c.id } });
  if (count >= 20) return ok({ error: "You can save up to 20 addresses" }, { status: 400 });
  const isDefault = b.isDefault || count === 0;
  if (isDefault) await db.address.updateMany({ where: { customerId: c.id }, data: { isDefault: false } });
  const address = await db.address.create({ data: { ...b, isDefault, customerId: c.id } });
  return ok({ address });
});
