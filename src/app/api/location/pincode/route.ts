import { ok, fail, handler, clientIp } from "@/lib/api";
import { checkPincode } from "@/lib/delivery";
import { rateLimit } from "@/lib/rate-limit";

export const GET = handler(async (req: Request) => {
  if (!rateLimit(`pin:${clientIp(req)}`, 40, 60_000).allowed) return fail(429, "Too many checks. Please wait a minute.");
  const pin = (new URL(req.url).searchParams.get("pin") || "").trim();
  return ok(await checkPincode(pin, true));
});
