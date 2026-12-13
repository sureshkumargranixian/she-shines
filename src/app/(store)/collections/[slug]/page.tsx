import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadListing, type ListingParams } from "@/lib/catalog";
import { Listing, PageIntro } from "@/components/store/Listing";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ListingParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await db.collection.findFirst({ where: { slug: (await params).slug, active: true } });
  return c ? { title: c.title, description: c.description || undefined, alternates: { canonical: `/collections/${c.slug}` } } : {};
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const sp = await searchParams;
  const c = await db.collection.findFirst({ where: { slug: (await params).slug, active: true }, include: { products: true } });
  if (!c) notFound();
  const where =
    c.rule === "bestseller" ? { isBestSeller: true } : c.rule === "new" ? { isNewArrival: true } : c.rule === "trending" ? { isTrending: true } : c.rule === "featured" ? { isFeatured: true } : { id: { in: c.products.map((p) => p.productId) } };
  const data = await loadListing(where, sp);
  return (
    <>
      <PageIntro title={c.title} description={c.description} crumbs={[{ label: "Collections" }, { label: c.title }]} />
      <div className="container-x mt-4">
        <Listing data={data} params={sp} />
      </div>
    </>
  );
}
