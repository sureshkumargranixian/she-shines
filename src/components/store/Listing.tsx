import Link from "next/link";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import type { loadListing, ListingParams } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";
import { FiltersBar } from "./Filters";

type Data = Awaited<ReturnType<typeof loadListing>>;

function pageHref(params: ListingParams, page: number) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null && k !== "page") sp.set(k, Array.isArray(v) ? v.join(",") : v);
  if (page > 1) sp.set("page", String(page));
  const s = sp.toString();
  return s ? `?${s}` : "?";
}

export function Listing({ data, params, emptyText }: { data: Data; params: ListingParams; emptyText?: string }) {
  return (
    <div>
      <FiltersBar facets={data.facets} total={data.total} sort={data.sort} priceRange={data.priceRange} hasDiscounts={data.hasDiscounts} />
      {data.products.length ? (
        <>
          <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
            {data.products.map((p, i) => (
              <ProductCard key={p.id} p={p} priority={i < 4} />
            ))}
          </div>
          {data.pageCount > 1 && (
            <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
              {data.page > 1 && (
                <Link href={pageHref(params, data.page - 1)} className="btn-outline btn-sm" aria-label="Previous page">
                  <ChevronLeft className="size-4" /> Previous
                </Link>
              )}
              <span className="px-3 text-sm text-ink-soft">
                Page {data.page} of {data.pageCount}
              </span>
              {data.page < data.pageCount && (
                <Link href={pageHref(params, data.page + 1)} className="btn-outline btn-sm" aria-label="Next page">
                  Next <ChevronRight className="size-4" />
                </Link>
              )}
            </nav>
          )}
        </>
      ) : (
        <div className="mx-auto max-w-md py-20 text-center">
          <SearchX className="mx-auto size-12 text-champagne" strokeWidth={1.3} />
          <p className="mt-4 font-display text-2xl">No products match</p>
          <p className="mt-2 text-ink-soft">{emptyText || "Try removing a filter or two to see more."}</p>
          <Link href="?" className="btn-outline mt-6">
            Clear all filters
          </Link>
        </div>
      )}
    </div>
  );
}

export function PageIntro({ title, description, crumbs, image }: { title: string; description?: string | null; crumbs: { label: string; href?: string }[]; image?: string | null }) {
  return (
    <div className="container-x pt-5 sm:pt-7">
      <Breadcrumbs items={crumbs} />
      <div className={`mt-3 flex items-end justify-between gap-6 ${image ? "" : ""}`}>
        <div>
          <h1 className="font-display text-[2rem] leading-tight sm:text-[2.6rem]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-ink-soft">{description}</p>}
        </div>
      </div>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  const all = [{ label: "Home", href: "/" }, ...items];
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            {c.href && i < all.length - 1 ? (
              <Link href={c.href} className="hover:text-ink">
                {c.label}
              </Link>
            ) : (
              <span className="text-ink-soft" aria-current={i === all.length - 1 ? "page" : undefined}>
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: `${process.env.APP_URL || ""}${c.href}` } : {}) })),
          }).replace(/</g, "\\u003c"),
        }}
      />
    </nav>
  );
}
