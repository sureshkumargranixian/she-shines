"use client";

import Image from "@/components/AppImage";
import Link from "next/link";
import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatINR } from "@/lib/utils";

type Item = { id: string; name: string; slug: string; price: number; image: string | null; hasVariants: boolean; inStock: boolean };

export function BoughtTogether({ items }: { items: Item[] }) {
  const { addToCart, toast } = useStore();
  const [picked, setPicked] = useState<string[]>(items.filter((i) => !i.hasVariants && i.inStock).map((i) => i.id));
  const [busy, setBusy] = useState(false);
  const addable = items.filter((i) => picked.includes(i.id));
  const total = addable.reduce((s, i) => s + i.price, 0);
  if (items.length < 2) return null;
  return (
    <section className="container-x py-8">
      <h2 className="section-title mb-5">Frequently bought together</h2>
      <div className="card flex flex-col gap-6 p-4 sm:p-6 lg:flex-row lg:items-center">
        <div className="flex flex-1 items-center gap-2 overflow-x-auto sm:gap-4">
          {items.map((it, idx) => (
            <div key={it.id} className="flex items-center gap-2 sm:gap-4">
              {idx > 0 && <Plus className="size-4 shrink-0 text-muted" />}
              <label className="relative w-28 shrink-0 cursor-pointer sm:w-36">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-mist">{it.image && <Image src={it.image} alt="" fill sizes="144px" className="object-cover" />}</span>
                <input
                  type="checkbox"
                  className="absolute left-2 top-2 size-5 accent-[#231c20]"
                  checked={picked.includes(it.id)}
                  disabled={it.hasVariants || !it.inStock || idx === 0}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, it.id] : picked.filter((x) => x !== it.id))}
                  aria-label={`Include ${it.name}`}
                />
                <Link href={`/p/${it.slug}`} className="mt-2 block truncate text-[13px] hover:text-champagne-deep">
                  {idx === 0 ? "This item: " : ""}
                  {it.name}
                </Link>
                <span className="text-sm font-semibold">{formatINR(it.price)}</span>
                {it.hasVariants && <span className="block text-[11px] text-muted">Choose options on its page</span>}
              </label>
            </div>
          ))}
        </div>
        <div className="shrink-0 lg:w-60">
          <p className="text-sm text-ink-soft">
            Total for {addable.length} item{addable.length === 1 ? "" : "s"}
          </p>
          <p className="mb-3 text-2xl font-semibold">{formatINR(total)}</p>
          <button
            disabled={!addable.length || busy}
            className="btn-primary w-full"
            onClick={async () => {
              setBusy(true);
              let okCount = 0;
              for (const it of addable) if (await addToCart(it.id, null, 1, { silent: true })) okCount++;
              setBusy(false);
              if (okCount) toast(`${okCount} item${okCount === 1 ? "" : "s"} added to your bag`, "success", { label: "View bag", href: "/cart" });
            }}
          >
            {busy && <Loader2 className="size-4 animate-spin" />} Add selected to bag
          </button>
        </div>
      </div>
    </section>
  );
}
