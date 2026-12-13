import { cookies } from "next/headers";
import { ok, handler } from "@/lib/api";
import { ADMIN_COOKIE } from "@/lib/auth/jwt";

export const POST = handler(async () => {
  (await cookies()).delete(ADMIN_COOKIE);
  return ok();
});
