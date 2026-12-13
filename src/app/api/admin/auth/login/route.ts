import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { ok, fail, handler, readJson, clientIp } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { ADMIN_COOKIE, ADMIN_MAX_AGE, cookieOptions, signToken } from "@/lib/auth/jwt";
import { audit } from "@/lib/auth/admin";

const Body = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200) });
// Unknown emails still run a bcrypt comparison so response time doesn't reveal which emails exist.
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync(crypto.randomUUID(), 12));

export const POST = handler(async (req: Request) => {
  const ip = clientIp(req);
  if (!rateLimit(`admin-login:${ip}`, 10, 15 * 60_000).allowed) return fail(429, "Too many login attempts. Try again in 15 minutes.");
  const { email, password } = Body.parse(await readJson(req));
  const user = await db.adminUser.findUnique({ where: { email } });
  if (user?.lockedUntil && user.lockedUntil > new Date()) return fail(423, "This account is temporarily locked after failed attempts. Try again later.");
  const valid = await bcrypt.compare(password, user?.passwordHash || getDummyHash());
  if (!user || !valid || !user.active) {
    if (user) {
      const failed = user.failedLogins + 1;
      await db.adminUser.update({
        where: { id: user.id },
        data: { failedLogins: failed >= 5 ? 0 : failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
      });
      await audit(user.id, "login_failed", "admin", user.id, `IP ${ip}`);
    }
    return fail(401, user && !user.active && valid ? "This admin account is disabled." : "Email or password is incorrect.");
  }
  await db.adminUser.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const token = await signToken({ sub: user.id, typ: "admin", role: user.role }, ADMIN_MAX_AGE);
  (await cookies()).set(ADMIN_COOKIE, token, cookieOptions(ADMIN_MAX_AGE));
  await audit(user.id, "login", "admin", user.id, `IP ${ip}`);
  return ok({ ok: true, name: user.name });
});
