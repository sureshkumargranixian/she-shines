import { ok, handler, readJson } from "@/lib/api";
import { HttpError, requireCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { AddressSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

async function own(id: string, customerId: string) {
  const a = await db.address.findFirst({ where: { id, customerId } });
  if (!a) throw new HttpError(404, "Address not found");
  return a;
}

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const c = await requireCustomer();
  const { id } = await ctx.params;
  await own(id, c.id);
  const b = AddressSchema.partial().parse(await readJson(req));
  if (b.isDefault) await db.address.updateMany({ where: { customerId: c.id }, data: { isDefault: false } });
  return ok({ address: await db.address.update({ where: { id }, data: b }) });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const c = await requireCustomer();
  const { id } = await ctx.params;
  await own(id, c.id);
  await db.address.delete({ where: { id } });
  return ok();
});
