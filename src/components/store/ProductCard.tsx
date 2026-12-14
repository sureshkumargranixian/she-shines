import Image from "@/components/AppImage";
import Link from "next/link";
import { Flame, Star } from "lucide-react";
import type { ProductCardData } from "@/lib/catalog";
import { discountPercent, formatINR } from "@/lib/utils";
import { WishlistButton, QuickAdd } from "./ProductCardActions";
import { OfferCountdown } from "./OfferCountdown";
import { getUrgency } from "@/lib/urgency";

export async function ProductCard({ p, priority = false, className = "" }: { p: ProductCardData; priority?: boolean; className?: string }) {
  const u = await getUrgency();
  const off = discountPercent(p.mrp, p.price);
  const soldOut = p.variants.length ? false : p.stock <= 0;
  const badge = p.isBestSeller ? "Bestseller" : p.isNewArrival ? "New" : p.isTrending ? "Trending" : null;
  const [first, second] = p.images;
  return (
    <article className={`group relative flex flex-col ${className}`}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-mist">
        <Link href={`/p/${p.slug}`} aria-label={p.name} className="absolute inset-0">
          {first ? (
            <>
              <Image src={first.url} alt={first.alt || p.name} fill priority={priority} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 260px" className={`object-cover transition duration-700 ease-out group-hover:scale-[1.04] ${second ? "group-hover:opacity-0" : ""}`} />
              {second && <Image src={second.url} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 260px" className="object-cover opacity-0 transition duration-700 ease-out group-hover:scale-[1.04] group-hover:opacity-100" />}
            </>
          ) : (
            <span className="grid h-full place-items-center font-display text-muted">SHE SHINES</span>
          )}
        </Link>
        {badge && <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-ink shadow-soft backdrop-blur">{badge}</span>}
        <WishlistButton productId={p.id} name={p.name} className="absolute right-2.5 top-2.5" />
        {soldOut ? (
          <span className="absolute inset-x-2.5 bottom-2.5 rounded-full bg-white/90 py-2 text-center text-xs font-medium text-ink-soft">Sold out</span>
        ) : (
          <QuickAdd productId={p.id} hasVariants={p.variants.length > 0} name={p.name} />
        )}
      </div>
      <div className="flex flex-1 flex-col px-0.5 pt-3">
        {p.brand && <p className="mb-0.5 text-[11.5px] text-muted">{p.brand.name}</p>}
        <h3 className="line-clamp-2 text-[14px] leading-snug text-ink">
          <Link href={`/p/${p.slug}`} className="hover:text-champagne-deep">
            {p.name}
          </Link>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-[15px] font-semibold" data-price={p.price}>{formatINR(p.price)}</span>
          {off > 0 && (
            <>
              <span className="text-[12.5px] text-muted line-through">{formatINR(p.mrp)}</span>
              <span className="text-[12.5px] font-medium text-rose">{off}% off</span>
            </>
          )}
        </div>
        {/* At most one urgency line per card, from real data: offer timer, then low stock, then recent sales. */}
        {!soldOut &&
          (u.offerLive(p.saleEndsAt) ? (
            <OfferCountdown endsAt={p.saleEndsAt!.toISOString()} variant="compact" className="mt-1" />
          ) : u.isLowStock(p.stock) ? (
            <p className="mt-1 text-[12px] font-medium text-rose">Only {p.stock} left</p>
          ) : u.isSellingFast(p.id) ? (
            <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-champagne-deep">
              <Flame className="size-3.5" /> Selling fast
            </p>
          ) : null)}
        {p.ratingCount > 0 && (
          <p className="mt-1 flex items-center gap-1 text-[12px] text-ink-soft">
            <Star className="size-3 fill-champagne text-champagne" /> {p.ratingAvg.toFixed(1)} <span className="text-muted">({p.ratingCount})</span>
          </p>
        )}
      </div>
    </article>
  );
}
