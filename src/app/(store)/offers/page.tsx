import { OfferCountdown } from "@/components/store/OfferCountdown";
import type { Metadata } from "next";
import { Ticket } from "lucide-react";
import { db } from "@/lib/db";
import { getProductsForRail } from "@/lib/catalog";
import { PageIntro } from "@/components/store/Listing";
import { ProductRail } from "@/components/store/ProductRail";
import { formatDate, formatINR } from "@/lib/utils";
import { CopyCode } from "@/components/store/CopyCode";

export const metadata: Metadata = { title: "Offers & coupons", alternates: { canonical: "/offers" } };
export const dynamic = "force-dynamic";

export default async function Offers() {
  const now = new Date();
  const coupons = await db.coupon.findMany({
    where: { active: true, isPublic: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: { createdAt: "asc" },
  });
  const deals = await db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, mrp: true, price: true } });
  const best = deals.sort((a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp).slice(0, 10).map((d) => d.id);
  const products = await getProductsForRail("manual", { productIds: best, limit: 10 });
  return (
    <>
      <PageIntro title="Offers & coupons" description="Genuine savings — apply a code in your bag at checkout." crumbs={[{ label: "Offers" }]} />
      <div className="container-x mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {coupons.map((c) => (
          <div key={c.id} className="relative overflow-hidden rounded-[22px] border border-champagne/40 p-5" style={{ background: "linear-gradient(135deg,#fff 40%,#fbf3e6)" }}>
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-champagne-light text-champagne-deep">
                <Ticket className="size-5" strokeWidth={1.6} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl leading-tight">{c.title}</h2>
                {c.description && <p className="mt-1 text-sm text-ink-soft">{c.description}</p>}
                {c.endsAt && c.endsAt.getTime() - now.getTime() < 7 * 86400000 && <OfferCountdown endsAt={c.endsAt.toISOString()} variant="compact" className="mt-1.5" />}
                <p className="mt-2 text-xs text-muted">
                  {c.minOrder > 0 && `Min. order ${formatINR(c.minOrder)}. `}
                  {c.maxDiscount ? `Max. discount ${formatINR(c.maxDiscount)}. ` : ""}
                  {c.endsAt && `Valid till ${formatDate(c.endsAt)}.`}
                  {c.firstOrderOnly && " First order only."}
                </p>
              </div>
            </div>
            <CopyCode code={c.code} />
          </div>
        ))}
        {!coupons.length && <p className="text-ink-soft">No active coupons right now — check back soon.</p>}
      </div>
      <ProductRail title="Biggest savings today" subtitle="Real MRP vs. our price — no inflated discounts" products={products} />
    </>
  );
}
