import { cache } from "react";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

/**
 * Real-data urgency signals. Nothing here is invented: "only N left" reads live stock,
 * "selling fast" counts actual units sold in confirmed orders, and offer timers come
 * from an end time after which the price really changes.
 */
export const getUrgency = cache(async () => {
  const s = (await getSettings()).urgency;
  const since = new Date(Date.now() - Math.max(1, s.sellingFastDays) * 86400000);
  const sold = s.showSellingFast || s.showRecentSales
    ? await db.orderItem.groupBy({
        by: ["productId"],
        where: { productId: { not: null }, order: { placedAt: { gte: since }, status: { notIn: ["PENDING", "CANCELLED"] } } },
        _sum: { quantity: true },
      })
    : [];
  const recent = new Map<string, number>();
  for (const r of sold) if (r.productId) recent.set(r.productId, r._sum.quantity ?? 0);
  return {
    settings: s,
    recentSold: (id: string) => recent.get(id) ?? 0,
    isSellingFast: (id: string) => s.showSellingFast && (recent.get(id) ?? 0) >= Math.max(1, s.sellingFastMinSold),
    isLowStock: (stock: number) => s.showLowStock && stock > 0 && stock <= s.lowStockAt,
    offerLive: (endsAt: Date | null | undefined) => s.showOfferCountdown && !!endsAt && endsAt.getTime() > Date.now(),
  };
});
