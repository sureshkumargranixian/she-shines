"use client";

import Image from "@/components/AppImage";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, ShoppingBag, X } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { discountPercent, formatINR } from "@/lib/utils";

type Item = { id: string; name: string; slug: string; price: number; mrp: number; image: string | null; hasVariants: boolean; inStock: boolean };

export function WishlistView() {
  const { wishlist, ready, toggleWishlist, addToCart, customer } = useStore();
  const [items, setItems] = useState<Item[] | null>(null);
  const ids = [...wishlist].join(",");

  useEffect(() => {
    if (!ready) return;
    if (!ids) return setItems([]);
    api<{ products: Item[] }>(`/api/products/cards?ids=${ids}`).then((r) => setItems(r.products)).catch(() => setItems([]));
  }, [ids, ready]);

  if (!items) return <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-[4/5]" />)}</div>;
  if (!items.length)
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-blush">
          <Heart className="size-9 text-rose" strokeWidth={1.4} />
        </span>
        <h2 className="mt-5 font-display text-3xl">Nothing saved yet</h2>
        <p className="mt-2 text-ink-soft">Tap the heart on any product to keep it here{customer ? "" : " — log in to see it on every device"}.</p>
        <Link href="/products" className="btn-primary mt-6">
          Start exploring
        </Link>
      </div>
    );
  return (
    <>
      {!customer && (
        <p className="mt-2 text-sm text-ink-soft">
          Saved on this device.{" "}
          <Link href="/login?next=/wishlist" className="text-champagne-deep underline">
            Log in
          </Link>{" "}
          to keep your wishlist everywhere.
        </p>
      )}
      <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((p) => {
          const off = discountPercent(p.mrp, p.price);
          return (
            <div key={p.id} className="flex flex-col">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-mist">
                <Link href={`/p/${p.slug}`}>{p.image && <Image src={p.image} alt={p.name} fill sizes="(max-width:640px) 50vw, 20vw" className="object-cover" />}</Link>
                <button aria-label={`Remove ${p.name} from wishlist`} onClick={() => toggleWishlist(p.id)} className="absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full bg-white/90 shadow-soft hover:bg-white">
                  <X className="size-4" />
                </button>
              </div>
              <Link href={`/p/${p.slug}`} className="mt-3 line-clamp-2 text-sm hover:text-champagne-deep">
                {p.name}
              </Link>
              <p className="mt-1">
                <span className="font-semibold">{formatINR(p.price)}</span> {off > 0 && <span className="text-sm text-rose">{off}% off</span>}
              </p>
              {!p.inStock ? (
                <span className="mt-3 rounded-full bg-mist py-2.5 text-center text-sm text-muted">Out of stock</span>
              ) : p.hasVariants ? (
                <Link href={`/p/${p.slug}`} className="btn-outline btn-sm mt-3">
                  Choose options
                </Link>
              ) : (
                <button
                  className="btn-outline btn-sm mt-3"
                  onClick={async () => {
                    if (await addToCart(p.id)) toggleWishlist(p.id);
                  }}
                >
                  <ShoppingBag className="size-4" /> Move to bag
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
