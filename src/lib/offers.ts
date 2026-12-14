import { db } from "@/lib/db";

let lastRun = 0;

/**
 * Ends limited-time offers whose timer has run out: the price becomes `priceAfterSale`.
 * Cheap (one indexed UPDATE); throttled for page views, forced before pricing a cart or order
 * so an expired offer price can never be charged.
 */
export async function expireSales(force = false) {
  const now = Date.now();
  if (!force && now - lastRun < 20_000) return;
  lastRun = now;
  await db.$executeRaw`UPDATE "Product" SET "price" = COALESCE("priceAfterSale", "price"), "saleEndsAt" = NULL, "priceAfterSale" = NULL, "updatedAt" = NOW() WHERE "saleEndsAt" IS NOT NULL AND "saleEndsAt" <= NOW()`;
}
