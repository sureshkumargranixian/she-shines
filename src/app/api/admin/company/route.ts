import type { Prisma } from "@prisma/client";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { CompanySchema } from "@/lib/validators";

/** Saves the seller's company profile used on invoices. Every field is validated on the server too. */
export const PUT = handler(async (req: Request) => {
  const admin = await requireAdminApi("settings");
  const value = CompanySchema.parse(await readJson(req)) as Prisma.InputJsonObject;
  await db.setting.upsert({ where: { key: "company" }, create: { key: "company", value }, update: { value } });
  await audit(admin.id, "update", "settings", "company", "Company & billing profile");
  return ok({ company: value });
});
