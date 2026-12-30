"use client";

import { useState } from "react";
import { Check, Heart, Loader2, Plus, X } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { cn, formatINR } from "@/lib/utils";

export function WishlistButton({ productId, name, className, size = "sm" }: { productId: string; name: string; className?: string; size?: "sm" | "lg" }) {
  const { wishlist, toggleWishlist } = useStore();
  const on = wishlist.has(productId);
  const [burst, setBurst] = useState(0); // bumps on each save, replaying the pop
  return (
    <button
      type="button"
      onClick={() => {
        if (!on) setBurst((b) => b + 1);
        toggleWishlist(productId, name);
      }}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      className={cn(
        "relative grid place-items-center rounded-full transition active:scale-90",
        size === "sm" ? "size-9 bg-white/90 shadow-soft backdrop-blur hover:bg-white" : "size-12 border border-line bg-white hover:border-ink/30",
        className,
      )}
    >
      {burst > 0 && on && <span key={burst} aria-hidden className="burst absolute inset-0" />}
      <Heart key={`h${burst}`} className={cn(size === "sm" ? "size-[18px]" : "size-5", on ? "fill-rose text-rose" : "text-ink", burst > 0 && on && "animate-pop")} strokeWidth={1.7} />
    </button>
  );
}

type Variant = { id: string; label: string; stock: number; price: number; mrp: number };

export function QuickAdd({ productId, hasVariants, name }: { productId: string; hasVariants: boolean; name: string }) {
  const { addToCart } = useStore();
  const [busy, setBusy] = useState(false);
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [added, setAdded] = useState(false);
  const flash = () => {
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  async function onClick() {
    if (busy) return;
    setBusy(true);
    if (hasVariants) {
      try {
        const r = await api<{ variants: Variant[] }>(`/api/products/${productId}/variants`);
        setVariants(r.variants);
      } catch {}
    } else if (await addToCart(productId)) {
      flash();
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-label={`Quick add ${name} to bag`}
        className={cn(
          "absolute bottom-2.5 right-2.5 flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium shadow-soft backdrop-blur transition active:scale-90 md:focus-visible:translate-y-0 md:focus-visible:opacity-100",
          added ? "bg-success text-white" : "bg-white/80 text-ink hover:bg-ink hover:text-white md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100",
        )}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : added ? <Check className="animate-pop size-4" /> : <Plus className="size-4 transition group-hover:rotate-90" />}
        <span className="hidden sm:inline">{added ? "Added" : "Add"}</span>
      </button>
      {variants && (
        <div className="absolute inset-0 z-10 flex flex-col justify-end rounded-[var(--radius-card)] bg-ink/25 p-2 backdrop-blur-[2px] animate-fade" onClick={() => setVariants(null)}>
          <div className="rounded-2xl bg-white p-3 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium">Choose an option</p>
              <button aria-label="Close" onClick={() => setVariants(null)} className="grid size-6 place-items-center rounded-full hover:bg-mist">
                <X className="size-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {variants.map((v) => (
                <button
                  key={v.id}
                  disabled={v.stock <= 0}
                  onClick={async () => {
                    if (await addToCart(productId, v.id)) {
                      setVariants(null);
                      flash();
                    }
                  }}
                  className="min-w-10 rounded-full border border-line px-2.5 py-1.5 text-xs hover:border-ink disabled:cursor-not-allowed disabled:text-muted disabled:line-through"
                  title={formatINR(v.price)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
