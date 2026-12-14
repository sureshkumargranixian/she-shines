import { z } from "zod";
import { ok, fail, handler, readJson, clientIp } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { notifyAdmin } from "@/lib/messaging";
import { normalizePhone } from "@/lib/utils";
import { rule } from "@/lib/validators";
import { checkEmail, checkMobile, checkName, checkText } from "@/lib/india";

const Schema = z.object({
  name: rule((v) => checkName(v, "your name")),
  phone: rule((v) => (v ? checkMobile(v) : "")).optional(),
  email: rule((v) => checkEmail(v, false)).optional(),
  message: rule((v) => checkText(v, "message", 10, 2000)),
  website: z.string().max(0).optional(), // honeypot: must stay empty
});

export const POST = handler(async (req: Request) => {
  if (!rateLimit(`contact:${clientIp(req)}`, 5, 60 * 60_000).allowed) return fail(429, "Too many messages. Please try again later or WhatsApp us.");
  const b = Schema.parse(await readJson(req));
  if (!b.phone && !b.email) return fail(400, "Share a phone number or email so we can reply");
  const phone = b.phone ? normalizePhone(b.phone) : null;
  if (b.phone && !phone) return fail(400, "Enter a valid 10-digit mobile number");
  const m = await db.contactMessage.create({ data: { name: b.name, phone, email: b.email || null, message: b.message } });
  await notifyAdmin("contact", `Message from ${b.name}`, b.message.slice(0, 120), `/admin/r/messages?open=${m.id}`);
  return ok();
});
