import { ok, fail, handler } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { saveImage } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  const admin = await requireAdminApi("dashboard");
  if (!rateLimit(`upload:${admin.id}`, 120, 60 * 60_000).allowed) return fail(429, "Upload limit reached. Try again later.");
  const form = await req.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") || "misc");
  if (!(file instanceof File)) return fail(400, "Choose an image to upload");
  const wide = folder === "banners";
  const url = await saveImage(file, folder, wide ? 2400 : 1600);
  await audit(admin.id, "upload", "image", undefined, url);
  return ok({ url });
});
