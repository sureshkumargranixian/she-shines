import { z } from "zod";
import { ok, fail, handler, readJson, clientIp } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { notifyAdmin } from "@/lib/messaging";
import { normalizePhone } from "@/lib/utils";
import { rule } from "@/lib/validators";
import { checkCompanyName, checkMobile, checkName, checkText } from "@/lib/india";

const Schema = z.object({
  name: rule((v) => checkName(v, "your name")),
  mobile: rule(checkMobile),
  whatsapp: rule((v) => (v ? checkMobile(v).replace("mobile", "WhatsApp") : "")).optional(),
  businessName: rule((v) => (v ? checkCompanyName(v).replace("company", "business") : "")).optional(),
  category: z.string().trim().min(1, "Choose a category").max(80),
  requirements: rule((v) => checkText(v, "requirements", 10, 2000)),
  quantity: rule((v) => (/\d/.test(v) ? checkText(v, "quantity", 1, 60) : "Include a number, e.g. 150 pieces")),
  location: rule((v) => (v ? checkText(v, "location", 2, 120) : "")).optional(),
  additionalInfo: rule((v) => (v ? checkText(v, "additional information", 2, 500) : "")).optional(),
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
