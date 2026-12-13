import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { loadListing, searchWhere, type ListingParams } from "@/lib/catalog";
import { Listing, PageIntro } from "@/components/store/Listing";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const sp = await searchParams;
  const q = String(sp.q || "").trim().slice(0, 60);
  const data = await loadListing(q ? searchWhere(q) : {}, sp);
  if (q) {
    await db.searchLog.upsert({ where: { term: q.toLowerCase() }, create: { term: q.toLowerCase(), lastResults: data.total }, update: { count: { increment: 1 }, lastResults: data.total } }).catch(() => {});
  }
  const popular = data.total ? [] : await db.searchTerm.findMany({ where: { isPopular: true }, orderBy: { sortOrder: "asc" }, take: 8 });
  return (
    <>
      <PageIntro title={q ? `Results for “${q}”` : "Search"} description={q ? `${data.total} product${data.total === 1 ? "" : "s"} found` : undefined} crumbs={[{ label: "Search" }]} />
      <div className="container-x mt-4">
        <Listing data={data} params={sp} emptyText="Check the spelling, try a more general word, or search by product code." />
        {popular.length > 0 && (
          <div className="mx-auto -mt-8 max-w-lg pb-10 text-center">
            <p className="mb-3 text-sm text-muted">Popular searches</p>
            <div className="flex flex-wrap justify-center gap-2">
              {popular.map((p) => (
                <Link key={p.id} href={`/search?q=${encodeURIComponent(p.term)}`} className="chip">
                  {p.term}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
