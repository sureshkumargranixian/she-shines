import { z } from "zod";
import { ok, fail, handler, readJson, clientIp } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { notifyAdmin } from "@/lib/messaging";
import { normalizePhone } from "@/lib/utils";

const Schema = z.object({
  name: z.string().trim().min(2).max(80),
  mobile: z.string().trim().max(16),
  whatsapp: z.string().trim().max(16).optional().or(z.literal("")),
  businessName: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80),
  requirements: z.string().trim().min(5).max(2000),
  quantity: z.string().trim().min(1).max(60),
  location: z.string().trim().max(120).optional(),
  additionalInfo: z.string().trim().max(500).optional(),
});

export const POST = handler(async (req: Request) => {
  if (!rateLimit(`enq:${clientIp(req)}`, 5, 60 * 60_000).allowed) return fail(429, "Too many enquiries from this network. Please call us instead.");
  const b = Schema.parse(await readJson(req));
  const mobile = normalizePhone(b.mobile);
  if (!mobile) return fail(400, "Enter a valid 10-digit mobile number");
  const e = await db.bulkEnquiry.create({ data: { ...b, mobile, whatsapp: b.whatsapp ? normalizePhone(b.whatsapp) || b.whatsapp : null } });
  await notifyAdmin("enquiry", `New bulk enquiry from ${b.businessName || b.name}`, `${b.category} · ${b.quantity}`, `/admin/r/enquiries?open=${e.id}`);
  return ok({ ok: true });
});
