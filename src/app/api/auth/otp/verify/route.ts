import { z } from "zod";
import { cookies } from "next/headers";
import { ok, fail, handler, readJson, clientIp } from "@/lib/api";
import { verifyOtp } from "@/lib/auth/otp";
import { rateLimit } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/utils";
import { db } from "@/lib/db";
import { CUSTOMER_COOKIE, CUSTOMER_MAX_AGE, GUEST_CART_COOKIE, cookieOptions, signToken } from "@/lib/auth/jwt";
import { mergeGuestCart } from "@/lib/cart";

export const POST = handler(async (req: Request) => {
  if (!rateLimit(`otp-verify:${clientIp(req)}`, 30, 10 * 60_000).allowed) return fail(429, "Too many attempts. Please wait a few minutes.");
  const b = z.object({ phone: z.string().max(20), code: z.string().regex(/^\d{4,6}$/, "Enter the code you received") }).parse(await readJson(req));
  const phone = normalizePhone(b.phone);
  if (!phone) return fail(400, "Enter a valid mobile number");
  await verifyOtp(phone, b.code);
  const existing = await db.customer.findUnique({ where: { phone } });
  if (existing?.status === "BLOCKED") return fail(403, "This account is blocked. Please contact customer support.");
  const customer = existing
    ? await db.customer.update({ where: { id: existing.id }, data: { lastLoginAt: new Date() } })
    : await db.customer.create({ data: { phone, lastLoginAt: new Date() } });
  const store = await cookies();
  await mergeGuestCart(customer.id, store.get(GUEST_CART_COOKIE)?.value);
  store.delete(GUEST_CART_COOKIE);
  store.set(CUSTOMER_COOKIE, await signToken({ sub: customer.id, typ: "customer" }, CUSTOMER_MAX_AGE), cookieOptions(CUSTOMER_MAX_AGE));
  return ok({ ok: true, isNew: !existing, needsName: !customer.name });
});
