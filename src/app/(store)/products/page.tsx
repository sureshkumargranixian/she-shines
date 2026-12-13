import type { Metadata } from "next";
import { loadListing, type ListingParams } from "@/lib/catalog";
import { Listing, PageIntro } from "@/components/store/Listing";

export const metadata: Metadata = { title: "Shop all", alternates: { canonical: "/products" } };

export default async function AllProducts({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const sp = await searchParams;
  const data = await loadListing({}, sp);
  const title = sp.sort === "newest" ? "New arrivals" : sp.sort === "popular" ? "Best sellers" : "Shop all";
  return (
    <>
      <PageIntro title={title} crumbs={[{ label: title }]} />
      <div className="container-x mt-4">
        <Listing data={data} params={sp} />
      </div>
    </>
  );
}
