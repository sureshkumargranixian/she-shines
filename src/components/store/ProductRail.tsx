import Link from "next/link";
import { Kinetic } from "./Kinetic";
import type { ProductCardData } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";
import { RailScroller } from "./RailScroller";

export function SectionHeading({ title, subtitle, href, linkLabel = "View all" }: { title?: string; subtitle?: string; href?: string; linkLabel?: string }) {
  if (!title) return null;
  return (
    <div className="mb-5 flex items-end justify-between gap-4 sm:mb-7">
      <div>
        <h2 className="section-title">
          <Kinetic text={title} mode="scroll" />
        </h2>
        {subtitle && <p className="mt-1 text-sm text-ink-soft sm:text-[15px]">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 rounded-full border border-line px-4 py-2 text-sm text-ink-soft transition hover:border-ink hover:text-ink">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

export function ProductRail({ title, subtitle, href, products }: { title?: string; subtitle?: string; href?: string; products: ProductCardData[] }) {
  if (!products.length) return null;
  return (
    <section className="container-x py-8 sm:py-10">
      <SectionHeading title={title} subtitle={subtitle} href={href} />
      <RailScroller>
        {products.map((p) => (
          <ProductCard key={p.id} p={p} className="w-[46%] shrink-0 snap-start sm:w-[31%] md:w-[23.5%] lg:w-[18.6%]" />
        ))}
      </RailScroller>
    </section>
  );
}
