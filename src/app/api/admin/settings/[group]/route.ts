import type { Prisma } from "@prisma/client";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { getSettingsGroup } from "@/lib/admin/settings-schema";
import { buildData } from "@/lib/admin/resource-server";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth/customer";
import type { Resource } from "@/lib/admin/resources";

export const PUT = handler(async (req: Request, { params }: { params: Promise<{ group: string }> }) => {
  const group = getSettingsGroup((await params).group);
  if (!group) return fail(404, "Unknown settings group");
  const admin = await requireAdminApi(group.permission);
  const fake = { key: "settings-" + group.key, fields: group.fields, model: "setting" } as Resource;
  const { data } = await buildData(fake, await readJson(req), "update");
  // Specific checks
  if (group.key === "general" && data.whatsapp && !/^\d{10,15}$/.test(String(data.whatsapp))) throw new HttpError(400, "WhatsApp number: digits only, with country code");
  if (group.key === "analytics") {
    if (data.ga4Id && !/^G-[A-Z0-9]{4,15}$/.test(String(data.ga4Id))) throw new HttpError(400, "GA4 ID should look like G-XXXXXXXXXX");
    if (data.metaPixelId && !/^\d{6,20}$/.test(String(data.metaPixelId))) throw new HttpError(400, "Meta Pixel ID should be digits only");
  }
  if (group.key === "social") {
    for (const k of ["instagram", "facebook", "youtube"]) {
      const v = data[k];
      if (v && !/^https:\/\//.test(String(v))) throw new HttpError(400, `${k[0].toUpperCase() + k.slice(1)} link must start with https://`);
    }
  }
  for (const f of group.fields) if (f.name in data && data[f.name] === null) data[f.name] = f.type === "number" || f.type === "money" || f.type === "percent" ? 0 : "";
  const current = await db.setting.findUnique({ where: { key: group.key } });
  const value: Prisma.InputJsonObject = { ...((current?.value as object) || {}), ...(data as Prisma.InputJsonObject) };
  await db.setting.upsert({ where: { key: group.key }, create: { key: group.key, value }, update: { value } });
  await audit(admin.id, "update", "settings", group.key, Object.keys(data).join(", "));
  return ok();
});
