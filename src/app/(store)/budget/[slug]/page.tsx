import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadListing, type ListingParams } from "@/lib/catalog";
import { Listing, PageIntro } from "@/components/store/Listing";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ListingParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await db.priceCollection.findFirst({ where: { slug: (await params).slug, active: true } });
  return c ? { title: `${c.label} — budget picks`, alternates: { canonical: `/budget/${c.slug}` } } : {};
}

export default async function BudgetPage({ params, searchParams }: Props) {
  const sp = await searchParams;
  const c = await db.priceCollection.findFirst({ where: { slug: (await params).slug, active: true } });
  if (!c) notFound();
  const data = await loadListing({ price: { gte: c.minPrice, ...(c.maxPrice != null ? { lte: c.maxPrice } : {}) } }, sp);
  return (
    <>
      <PageIntro title={c.label} description={c.tagline} crumbs={[{ label: "Shop by budget" }, { label: c.label }]} />
      <div className="container-x mt-4">
        <Listing data={data} params={sp} />
      </div>
    </>
  );
}
