import fs from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

/** Serves locally stored uploads. Path traversal is blocked; only .webp files are served. */
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const root = path.resolve(env.uploadDir);
  const file = path.resolve(root, ...parts);
  if (!file.startsWith(root + path.sep) || !file.endsWith(".webp")) return new Response("Not found", { status: 404 });
  try {
    const buf = await fs.readFile(file);
    return new Response(new Uint8Array(buf), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
