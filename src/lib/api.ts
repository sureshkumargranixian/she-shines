import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "@/lib/auth/customer";

export function ok(data: unknown = { ok: true }, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Wraps a route handler with consistent error handling. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message);
      if (e instanceof ZodError) {
        const first = e.issues[0];
        // Our own rules already name the field ("Enter the PIN code"); zod's built-ins need the path.
        const msg = !first ? "Invalid input" : first.code === "custom" ? first.message : `${first.path.join(".") || "Input"}: ${first.message}`;
        return fail(400, msg, { issues: e.issues, fields: Object.fromEntries(e.issues.map((i) => [i.path.join("."), i.message])) });
      }
      const code = (e as { code?: string })?.code;
      if (code === "P2002") return fail(409, "That value is already in use (must be unique).");
      if (code === "P2003") return fail(409, "This item is linked to other records and cannot be removed.");
      if (code === "P2025") return fail(404, "Record not found");
      console.error(e);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}

export async function readJson(req: Request, maxBytes = 1_000_000) {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request too large");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}
