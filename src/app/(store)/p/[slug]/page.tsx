import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { db } from "@/lib/db";
import { activeProduct, getProductsForRail } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { expireSales } from "@/lib/offers";
import { getUrgency } from "@/lib/urgency";
import { resolveGst } from "@/lib/tax";
import { splitInclusive } from "@/lib/pricing";
import { cleanHtml, plainText } from "@/lib/sanitize";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import { Breadcrumbs } from "@/components/store/Listing";
import { ProductGallery } from "@/components/store/ProductGallery";
import { BuyBox } from "@/components/store/BuyBox";
import { ProductRail } from "@/components/store/ProductRail";
import { BoughtTogether } from "@/components/store/BoughtTogether";
import { RecentlyViewed } from "@/components/store/RecentlyViewed";
import { TrackView } from "@/components/store/TrackView";
import { ReviewForm, Stars } from "@/components/store/Reviews";

type Props = { params: Promise<{ slug: string }> };

async function getProduct(slug: string) {
  await expireSales();
  return db.product.findFirst({
    where: { slug, ...activeProduct },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { active: true }, orderBy: { sortOrder: "asc" } },
      brand: true,
      category: { include: { parent: true } },
      reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  const description = p.seoDescription || p.shortDescription || plainText(p.description).slice(0, 160);
  return {
    title: p.seoTitle || p.name,
    description,
    alternates: { canonical: `/p/${p.slug}` },
    openGraph: { type: "website", title: p.name, description, images: p.images.slice(0, 1).map((i) => ({ url: i.url, alt: i.alt || p.name })) },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const settings = await getSettings();
  const urgency = await getUrgency();
  const gst = resolveGst(p, settings);
  const recentSold = urgency.recentSold(p.id);
  const defs = await db.attributeDefinition.findMany({ where: { group: p.category.attributeGroup }, orderBy: { sortOrder: "asc" } });
  const attrs = (p.attributes || {}) as Record<string, unknown>;

  const fmt = (v: unknown, type: string) => {
    if (v == null || v === "") return null;
    if (type === "boolean") return v ? "Yes" : "No";
    if (type === "date" && typeof v === "string") return formatDate(v);
    return Array.isArray(v) ? v.join(", ") : String(v);
  };
  const longFields = defs.filter((d) => d.type === "textarea" && fmt(attrs[d.key], d.type));
  const specs: [string, string][] = [
    ["Product code", p.sku],
    ...(p.brand ? [["Brand", p.brand.name] as [string, string]] : []),
    ...(p.color ? [["Colour", p.color] as [string, string]] : []),
    ...(p.material ? [["Material", p.material] as [string, string]] : []),
    ...(p.occasion ? [["Occasion", p.occasion] as [string, string]] : []),
    ...defs.filter((d) => d.type !== "textarea" && d.key !== "sizes").map((d) => [d.label, fmt(attrs[d.key], d.type)] as [string, string | null]).filter((x): x is [string, string] => !!x[1]),
    ...(p.lengthCm && p.widthCm && p.heightCm ? [["Dimensions", `${p.lengthCm} × ${p.widthCm} × ${p.heightCm} cm`] as [string, string]] : []),
    ...(p.weightGrams ? [["Weight", `${p.weightGrams} g`] as [string, string]] : []),
  ];

  const variants = p.variants.map((v) => ({
    id: v.id,
    label: v.size || v.shade || v.color || v.sku,
    stock: v.stock,
    price: v.price ?? p.price,
    mrp: v.mrp ?? p.mrp,
    kind: (v.size ? "size" : v.shade ? "shade" : "color") as "size" | "shade" | "color",
  }));

  const [related, together] = await Promise.all([
    getProductsForRail("category", { categoryId: p.category.parentId || p.categoryId, limit: 10, excludeId: p.id }),
    p.boughtTogether.length
      ? db.product.findMany({ where: { id: { in: p.boughtTogether }, ...activeProduct }, include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, variants: { where: { active: true }, select: { id: true } } } })
      : [],
  ]);

  const genuine = p.reviews.filter((r) => !r.isDemo);
  const avg = p.reviews.length ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : 0;
  const crumbs = [
    ...(p.category.parent ? [{ label: p.category.parent.name, href: `/c/${p.category.parent.slug}` }] : []),
    { label: p.category.name, href: `/c/${p.category.slug}` },
    { label: p.name },
  ];
  const inStock = p.variants.length ? p.variants.some((v) => v.stock > 0) : p.stock > 0;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    image: p.images.map((i) => `${env.appUrl}${i.url}`),
    description: plainText(p.description),
    brand: p.brand ? { "@type": "Brand", name: p.brand.name } : undefined,
    color: p.color || undefined,
    material: p.material || undefined,
    offers: {
      "@type": "Offer",
      url: `${env.appUrl}/p/${p.slug}`,
      priceCurrency: "INR",
      price: p.price,
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
    // Only genuine (non-demo) reviews are exposed to search engines.
    ...(genuine.length
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: (genuine.reduce((s, r) => s + r.rating, 0) / genuine.length).toFixed(1), reviewCount: genuine.length } }
      : {}),
  };

  return (
    <>
      <TrackView productId={p.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="container-x pt-5">
        <Breadcrumbs items={crumbs} />
        <div className="mt-5 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <ProductGallery images={p.images.slice(0, 5)} name={p.name} />
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              {p.isBestSeller && <span className="rounded-full bg-champagne-light px-3 py-1 text-xs font-medium text-champagne-deep">Bestseller</span>}
              {p.isNewArrival && <span className="rounded-full bg-blush px-3 py-1 text-xs font-medium text-rose">New arrival</span>}
              {p.isTrending && <span className="rounded-full bg-mist px-3 py-1 text-xs font-medium text-ink-soft">Trending</span>}
            </div>
            {p.brand && <p className="mt-3 text-sm text-muted">{p.brand.name}</p>}
            <h1 className="mt-1 font-display text-[1.9rem] leading-tight sm:text-[2.4rem]">{p.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span>Code: {p.sku}</span>
              {p.reviews.length > 0 && (
                <a href="#reviews" className="flex items-center gap-1.5 hover:text-ink">
                  <Stars value={avg} /> {avg.toFixed(1)} · {p.reviews.length} review{p.reviews.length === 1 ? "" : "s"}
                </a>
              )}
            </div>
            {p.shortDescription && <p className="mt-4 text-ink-soft">{p.shortDescription}</p>}
            <div className="mt-6">
              <BuyBox
                product={{ id: p.id, name: p.name, price: p.price, mrp: p.mrp, stock: p.stock, codAvailable: p.codAvailable }}
                variants={variants}
                freeShipping={settings.shipping.freeShippingThreshold}
                gstRate={settings.tax.showGstOnProductPage ? gst.rate : null}
                urgency={{
                  lowStockAt: urgency.settings.showLowStock ? urgency.settings.lowStockAt : 0,
                  offer: urgency.offerLive(p.saleEndsAt) ? { endsAt: p.saleEndsAt!.toISOString(), afterPrice: p.priceAfterSale } : null,
                  sellingFast: urgency.isSellingFast(p.id) ? (urgency.settings.showRecentSales ? { sold: recentSold, days: urgency.settings.sellingFastDays } : { sold: 0, days: 0 }) : null,
                }}
              />
            </div>
            <ul className="mt-6 grid grid-cols-3 gap-2 text-center text-[12px] text-ink-soft">
              <li className="rounded-2xl border border-line p-3">
                <Truck className="mx-auto mb-1 size-5 text-champagne-deep" strokeWidth={1.6} /> Fast delivery
              </li>
              <li className="rounded-2xl border border-line p-3">
                <RotateCcw className="mx-auto mb-1 size-5 text-champagne-deep" strokeWidth={1.6} />
                {p.returnable ? `${settings.returns.returnWindowDays}-day returns` : "Non-returnable"}
              </li>
              <li className="rounded-2xl border border-line p-3">
                <ShieldCheck className="mx-auto mb-1 size-5 text-champagne-deep" strokeWidth={1.6} /> Secure checkout
              </li>
            </ul>

            <div className="mt-8 divide-y divide-line border-y border-line">
              <details open className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                  Description <span className="text-xl text-muted transition group-open:rotate-45">+</span>
                </summary>
                <div className="prose-shine mt-3" dangerouslySetInnerHTML={{ __html: cleanHtml(p.description) }} />
              </details>
              <details open className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                  Specifications <span className="text-xl text-muted transition group-open:rotate-45">+</span>
                </summary>
                <dl className="mt-3 grid grid-cols-[minmax(120px,40%)_1fr] gap-x-4 gap-y-2 text-sm">
                  {specs.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-muted">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              {longFields.map((d) => (
                <details key={d.key} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                    {d.label} <span className="text-xl text-muted transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 whitespace-pre-line text-sm text-ink-soft">{fmt(attrs[d.key], d.type)}</p>
                </details>
              ))}
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                  Delivery & returns <span className="text-xl text-muted transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-ink-soft">
                  Dispatched in 1–2 working days. Free delivery above ₹{settings.shipping.freeShippingThreshold}.{" "}
                  {p.returnable ? `Easy returns within ${settings.returns.returnWindowDays} days of delivery.` : "This item can only be returned if damaged or incorrect."}{" "}
                  <Link href="/pages/returns-and-refunds" className="text-champagne-deep underline">
                    Read the policy
                  </Link>
                </p>
              </details>
            </div>
          </div>
        </div>
      </div>

      <BoughtTogether
        items={[p, ...together].map((x) => ({
          id: x.id,
          name: x.name,
          slug: x.slug,
          price: x.price,
          image: x.images[0]?.url ?? null,
          hasVariants: x.variants.length > 0,
          inStock: x.variants.length ? true : x.stock > 0,
        }))}
      />

      <section id="reviews" className="container-x scroll-mt-32 py-8">
        <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
          <div>
            <h2 className="section-title">Reviews</h2>
            {p.reviews.length > 0 ? (
              <div className="mt-4 flex items-center gap-3">
                <span className="font-display text-5xl">{avg.toFixed(1)}</span>
                <span>
                  <Stars value={avg} />
                  <span className="block text-sm text-muted">
                    {p.reviews.length} review{p.reviews.length === 1 ? "" : "s"}
                  </span>
                </span>
              </div>
            ) : (
              <p className="mt-3 text-ink-soft">No reviews yet — be the first to share your thoughts.</p>
            )}
            <div className="mt-6">
              <ReviewForm productId={p.id} />
            </div>
          </div>
          <ul className="space-y-4">
            {p.reviews.map((r) => (
              <li key={r.id} className="rounded-2xl border border-line p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={r.rating} />
                  {r.title && <span className="font-medium">{r.title}</span>}
                  {r.isDemo && <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] text-muted">Demo review</span>}
                </div>
                <p className="mt-2 text-sm text-ink-soft">{r.body}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                  {r.name} · {formatDate(r.createdAt)}
                  {r.verified && (
                    <span className="flex items-center gap-1 text-success">
                      <BadgeCheck className="size-3.5" /> Verified purchase
                    </span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ProductRail title="You may also like" products={related} href={`/c/${p.category.parent?.slug || p.category.slug}`} />
      <RecentlyViewed excludeId={p.id} />
    </>
  );
}
