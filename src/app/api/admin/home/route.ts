import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { SECTION_LIBRARY } from "@/lib/home";

const types = SECTION_LIBRARY.map((s) => s.type) as [string, ...string[]];
const Section = z.object({
  id: z.string().min(1).max(40),
  type: z.enum(types),
  enabled: z.boolean(),
  title: z.string().max(120).optional(),
  subtitle: z.string().max(300).optional(),
  config: z.record(z.string(), z.unknown()),
});
const Body = z.object({ action: z.enum(["draft", "publish", "discard"]), sections: z.array(Section).max(40).optional() });

/** Keeps only known, safe config values (links must be relative or https). */
function cleanConfig(c: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) {
    if (typeof v === "string") {
      const s = v.slice(0, 500);
      if (["link", "viewAllLink", "image", "mobileImage"].includes(k) && s && !(s.startsWith("/") || /^https:\/\//.test(s))) continue;
      out[k] = s;
    } else if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.max(0, Math.min(100, Math.round(v)));
    else if (typeof v === "boolean") out[k] = v;
    else if (Array.isArray(v)) {
      out[k] = v.slice(0, 60).map((x) =>
        typeof x === "string" ? x.slice(0, 60) : typeof x === "object" && x ? Object.fromEntries(Object.entries(x).map(([a, b]) => [a, String(b ?? "").slice(0, 120)])) : null,
      ).filter((x) => x !== null);
    }
  }
  return out;
}

export const PUT = handler(async (req: Request) => {
  const admin = await requireAdminApi("content");
  const { action, sections } = Body.parse(await readJson(req, 500_000));
  const doc = await db.contentDocument.findUnique({ where: { key: "home" } });
  if (action === "discard") {
    if (doc) await db.contentDocument.update({ where: { key: "home" }, data: { draft: doc.published as Prisma.InputJsonValue } });
    await audit(admin.id, "discard", "home", "home");
    return ok();
  }
  const layout = { sections: (sections || []).map((s) => ({ ...s, config: cleanConfig(s.config) })) } as Prisma.InputJsonObject;
  await db.contentDocument.upsert({
    where: { key: "home" },
    create: { key: "home", draft: layout, published: action === "publish" ? layout : { sections: [] }, publishedAt: action === "publish" ? new Date() : null },
    update: { draft: layout, ...(action === "publish" ? { published: layout, publishedAt: new Date() } : {}) },
  });
  await audit(admin.id, action, "home", "home", `${layout.sections && (layout.sections as unknown[]).length} sections`);
  return ok();
});
