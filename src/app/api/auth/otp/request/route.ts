import { z } from "zod";
import { ok, fail, handler, readJson, clientIp } from "@/lib/api";
import { requestOtp } from "@/lib/auth/otp";
import { rateLimit } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/utils";

export const POST = handler(async (req: Request) => {
  const ip = clientIp(req);
  if (!rateLimit(`otp-req:${ip}`, 10, 10 * 60_000).allowed) return fail(429, "Too many requests. Please try again in a few minutes.");
  const { phone: raw } = z.object({ phone: z.string().max(20) }).parse(await readJson(req));
  const phone = normalizePhone(raw);
  if (!phone) return fail(400, "Enter a valid 10-digit Indian mobile number");
  const r = await requestOtp(phone, ip);
  // The OTP itself is never returned. In dev mode the UI only explains the rule.
  return ok({ sent: true, length: r.length, devMode: r.dev });
});
