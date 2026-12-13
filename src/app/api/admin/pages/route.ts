import { z } from "zod";
import { ok, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";

export const POST = handler(async (req: Request) => {
  const admin = await requireAdminApi("content");
  const { title } = z.object({ title: z.string().trim().min(2).max(120) }).parse(await readJson(req));
  let slug = slugify(title) || "page";
  for (let i = 2; await db.page.findUnique({ where: { slug } }); i++) slug = `${slugify(title)}-${i}`;
  const page = await db.page.create({ data: { title, slug, draftContent: "<p></p>", content: "", published: false, showInFooter: false } });
  await audit(admin.id, "create", "page", page.id, title);
  return ok({ id: page.id });
});
