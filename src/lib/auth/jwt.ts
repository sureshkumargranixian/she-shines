import { SignJWT, jwtVerify } from "jose";
import { getAuthSecret } from "@/lib/env";

export type TokenPayload = { sub: string; typ: "customer" | "admin"; role?: string };

export async function signToken(payload: TokenPayload, maxAgeSeconds: number) {
  return new SignJWT({ typ: payload.typ, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAgeSeconds)
    .sign(getAuthSecret());
}

export async function verifyToken(token: string | undefined | null): Promise<TokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecret(), { algorithms: ["HS256"] });
    if (!payload.sub || (payload.typ !== "customer" && payload.typ !== "admin")) return null;
    return { sub: payload.sub, typ: payload.typ, role: payload.role as string | undefined };
  } catch {
    return null;
  }
}

export const CUSTOMER_COOKIE = "ss_session";
export const ADMIN_COOKIE = "ss_admin";
export const GUEST_CART_COOKIE = "ss_cart";
export const CUSTOMER_MAX_AGE = 60 * 60 * 24 * 30;
export const ADMIN_MAX_AGE = 60 * 60 * 12;

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.APP_URL || "").startsWith("https://"),
    path: "/",
    maxAge,
  };
}
