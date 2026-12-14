"use client";

import { appFetch } from "@/lib/base-path";
import { useEffect, useState } from "react";
import Image from "@/components/AppImage";
import Link from "next/link";
import { formatINR, discountPercent } from "@/lib/utils";
import { SectionHeadingClient } from "./SectionHeadingClient";

const KEY = "ss_recently_viewed";
type Item = { id: string; name: string; slug: string; price: number; mrp: number; image: string | null };

export function trackView(productId: string) {
  try {
    const ids: string[] = JSON.parse(localStorage.getItem(KEY) || "[]");
    localStorage.setItem(KEY, JSON.stringify([productId, ...ids.filter((i) => i !== productId)].slice(0, 16)));
  } catch {}
}

export function RecentlyViewed({ title = "Recently viewed", excludeId }: { title?: string; excludeId?: string }) {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    let ids: string[] = [];
    try {
      ids = JSON.parse(localStorage.getItem(KEY) || "[]").filter((i: string) => i !== excludeId).slice(0, 12);
    } catch {}
    if (!ids.length) return;
    appFetch(`/api/products/cards?ids=${ids.join(",")}`)
      .then((r) => r.json())
      .then((d) => setItems(d.products || []))
      .catch(() => {});
  }, [excludeId]);
  if (!items.length) return null;
  return (
    <section className="container-x py-8 sm:py-10">
      <SectionHeadingClient title={title} />
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {items.map((p) => {
          const off = discountPercent(p.mrp, p.price);
          return (
            <Link key={p.id} href={`/p/${p.slug}`} className="group flex w-[240px] shrink-0 items-center gap-3 rounded-2xl border border-line p-2 pr-4 transition hover:border-ink/25 hover:shadow-soft">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-mist">{p.image && <Image src={p.image} alt="" fill sizes="64px" className="object-cover" />}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm">{p.name}</span>
                <span className="text-sm font-semibold">{formatINR(p.price)}</span> {off > 0 && <span className="text-xs text-rose">{off}% off</span>}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
