import { cookies } from "next/headers";
import { ok, handler } from "@/lib/api";
import { CUSTOMER_COOKIE } from "@/lib/auth/jwt";

export const POST = handler(async () => {
  (await cookies()).delete(CUSTOMER_COOKIE);
  return ok();
});
