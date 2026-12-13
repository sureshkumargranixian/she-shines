import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { cleanHtml } from "@/lib/sanitize";
import { slugify } from "@/lib/utils";

type Ctx = { params: Promise<{ id: string }> };
const Body = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(120),
  draftContent: z.string().max(200_000),
  seoTitle: z.string().max(70).nullable().optional(),
  seoDescription: z.string().max(170).nullable().optional(),
  showInFooter: z.boolean(),
  action: z.enum(["draft", "publish", "unpublish"]),
});

export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const admin = await requireAdminApi("content");
  const { id } = await params;
  const b = Body.parse(await readJson(req));
  const slug = slugify(b.slug || b.title);
  if (!slug) return fail(400, "Web address is required");
  const clash = await db.page.findFirst({ where: { slug, id: { not: id } } });
  if (clash) return fail(409, "Another page already uses this web address");
  const html = cleanHtml(b.draftContent);
  const data = {
    title: b.title, slug, draftContent: html, seoTitle: b.seoTitle || null, seoDescription: b.seoDescription || null, showInFooter: b.showInFooter,
    ...(b.action === "publish" ? { content: html, published: true, publishedAt: new Date() } : {}),
    ...(b.action === "unpublish" ? { published: false } : {}),
  };
  await db.page.update({ where: { id }, data });
  await audit(admin.id, b.action, "page", id, b.title);
  return ok({ slug });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const admin = await requireAdminApi("content");
  const { id } = await params;
  const p = await db.page.delete({ where: { id } });
  await audit(admin.id, "delete", "page", id, p.title);
  return ok();
});
