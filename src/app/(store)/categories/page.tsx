import type { Metadata } from "next";
import Image from "@/components/AppImage";
import Link from "next/link";
import { getCategoryTree } from "@/lib/catalog";
import { PageIntro } from "@/components/store/Listing";

export const metadata: Metadata = { title: "All categories", alternates: { canonical: "/categories" } };

export default async function Categories() {
  const tree = await getCategoryTree();
  return (
    <>
      <PageIntro title="All categories" crumbs={[{ label: "Categories" }]} />
      <div className="container-x mt-6 grid gap-5 md:grid-cols-2">
        {tree.map((c) => (
          <section key={c.id} className="card flex gap-4 overflow-hidden p-3 sm:p-4">
            <Link href={`/c/${c.slug}`} className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-2xl bg-mist sm:w-36">
              {c.image && <Image src={c.image} alt={c.name} fill sizes="144px" className="object-cover" />}
            </Link>
            <div className="min-w-0 py-1">
              <h2 className="font-display text-xl">
                <Link href={`/c/${c.slug}`} className="hover:text-champagne-deep">
                  {c.name}
                </Link>
              </h2>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {c.children.map((s) => (
                  <li key={s.id}>
                    <Link href={`/c/${s.slug}`} className="inline-block rounded-full bg-mist px-3 py-1 text-[13px] text-ink-soft hover:bg-blush hover:text-ink">
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
