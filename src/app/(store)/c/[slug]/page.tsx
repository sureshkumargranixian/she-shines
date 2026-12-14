import type { Metadata } from "next";
import Image from "@/components/AppImage";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { categoryWithDescendants, loadListing, type ListingParams } from "@/lib/catalog";
import { Listing, PageIntro } from "@/components/store/Listing";
import { env } from "@/lib/env";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ListingParams> };

async function getCategory(slug: string) {
  return db.category.findFirst({ where: { slug, active: true }, include: { parent: true, children: { where: { active: true }, orderBy: { sortOrder: "asc" } } } });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCategory((await params).slug);
  if (!c) return {};
  return {
    title: c.seoTitle || c.name,
    description: c.seoDescription || c.description || undefined,
    alternates: { canonical: `/c/${c.slug}` },
    openGraph: { images: c.bannerImage || c.image ? [c.bannerImage || c.image!] : [] },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = await getCategory(slug);
  if (!cat) notFound();
  const ids = await categoryWithDescendants(cat.id);
  const data = await loadListing({ categoryId: { in: ids } }, sp, cat.attributeGroup);
  const crumbs = [...(cat.parent ? [{ label: cat.parent.name, href: `/c/${cat.parent.slug}` }] : []), { label: cat.name }];
  const siblings = cat.parent ? await db.category.findMany({ where: { parentId: cat.parentId, active: true }, orderBy: { sortOrder: "asc" } }) : [];
  const subNav = cat.children.length ? cat.children : siblings;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: cat.name,
    description: cat.description,
    url: `${env.appUrl}/c/${cat.slug}`,
    mainEntity: { "@type": "ItemList", numberOfItems: data.total, itemListElement: data.products.slice(0, 12).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${env.appUrl}/p/${p.slug}`, name: p.name })) },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageIntro title={cat.name} description={cat.description} crumbs={crumbs} />
      {subNav.length > 0 && (
        <div className="container-x mt-5">
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {cat.parent && (
              <Link href={`/c/${cat.parent.slug}`} className="chip h-11 shrink-0">
                All {cat.parent.name}
              </Link>
            )}
            {subNav.map((s) => (
              <Link key={s.id} href={`/c/${s.slug}`} className={`flex h-11 shrink-0 items-center gap-2 rounded-full border pl-1 pr-4 text-sm transition ${s.id === cat.id ? "border-ink bg-ink text-white" : "border-line hover:border-ink/30"}`}>
                <span className="relative size-9 overflow-hidden rounded-full bg-mist">{s.image && <Image src={s.image} alt="" fill sizes="36px" className="object-cover" />}</span>
                {s.name}
              </Link>
            ))}
          </div>
        </div>
      )}
      <div className="container-x mt-4">
        <Listing data={data} params={sp} />
      </div>
    </>
  );
}
