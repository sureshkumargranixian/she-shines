import { ok, handler, clientIp } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  if (rateLimit(`view:${clientIp(req)}:${id}`, 1, 30 * 60_000).allowed) {
    await db.product.updateMany({ where: { id }, data: { viewCount: { increment: 1 } } });
  }
  return ok();
});
