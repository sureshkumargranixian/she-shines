"use client";

import Image from "@/components/AppImage";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Minus, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { cn, formatINR } from "@/lib/utils";

export type CartLine = { id: string; productId: string; variantId: string | null; name: string; slug: string; image: string | null; variantLabel: string | null; price: number; mrp: number; quantity: number; available: number; savedForLater: boolean; issue: string | null };
export type CartData = {
  active: CartLine[];
  saved: CartLine[];
  totals: { itemCount: number; mrpTotal: number; subtotal: number; productSavings: number; couponDiscount: number; couponCode: string | null; couponError: string | null; shippingFee: number; codFee: number; total: number; freeShippingRemaining: number };
  couponInput: string | null;
  hasIssues: boolean;
  codAllowed: boolean;
  freeShippingThreshold: number;
};

export function OrderSummary({ cart, extra }: { cart: CartData; extra?: React.ReactNode }) {
  const t = cart.totals;
  return (
    <dl className="space-y-2.5 text-[15px]">
      <div className="flex justify-between">
        <dt className="text-ink-soft">Total MRP ({t.itemCount} item{t.itemCount === 1 ? "" : "s"})</dt>
        <dd>{formatINR(t.mrpTotal)}</dd>
      </div>
      {t.productSavings > 0 && (
        <div className="flex justify-between text-success">
          <dt>Discount on MRP</dt>
          <dd>−{formatINR(t.productSavings)}</dd>
        </div>
      )}
      {t.couponDiscount > 0 && (
        <div className="flex justify-between text-success">
          <dt>Coupon ({t.couponCode})</dt>
          <dd>−{formatINR(t.couponDiscount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-ink-soft">Delivery fee</dt>
        <dd>{t.shippingFee ? formatINR(t.shippingFee) : <span className="text-success">Free</span>}</dd>
      </div>
      {t.codFee > 0 && (
        <div className="flex justify-between">
          <dt className="text-ink-soft">Cash on Delivery fee</dt>
          <dd>{formatINR(t.codFee)}</dd>
        </div>
      )}
      {extra}
      <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
        <dt>Total</dt>
        <dd data-testid="cart-total">{formatINR(t.total)}</dd>
      </div>
      {t.productSavings + t.couponDiscount > 0 && <p className="rounded-xl bg-success/10 px-3 py-2 text-center text-sm text-success">You save {formatINR(t.productSavings + t.couponDiscount)} on this order</p>}
    </dl>
  );
}

export function CouponBox({ cart, onChange }: { cart: CartData; onChange: () => void }) {
  const { toast } = useStore();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const applied = cart.totals.couponCode;
  if (applied)
    return (
      <div className="flex items-center justify-between rounded-2xl border border-dashed border-success/50 bg-success/5 px-4 py-3">
        <span className="flex items-center gap-2 text-sm">
          <Tag className="size-4 text-success" /> <b className="tracking-wider">{applied}</b> applied
        </span>
        <button
          className="text-sm text-ink-soft hover:text-danger"
          onClick={async () => {
            await api("/api/cart/coupon", { method: "DELETE" });
            onChange();
          }}
        >
          Remove
        </button>
      </div>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!code.trim()) return;
        setBusy(true);
        setError("");
        try {
          await api("/api/cart/coupon", { method: "POST", json: { code } });
          toast("Coupon applied");
          setCode("");
          onChange();
        } catch (err) {
          setError((err as Error).message);
        }
        setBusy(false);
      }}
    >
      <label htmlFor="coupon" className="label">
        Have a coupon?
      </label>
      <div className="flex gap-2">
        <input id="coupon" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter code" className="input h-11 uppercase tracking-wider" maxLength={30} />
        <button className="btn-outline btn-sm h-11 shrink-0 px-5" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
        </button>
      </div>
      {(error || (cart.couponInput && cart.totals.couponError)) && <p className="mt-2 text-sm text-danger">{error || cart.totals.couponError}</p>}
      <Link href="/offers" className="mt-2 inline-block text-xs text-champagne-deep underline">
        See available offers
      </Link>
    </form>
  );
}

export function CartView() {
  const { setCartCount, toast } = useStore();
  const [cart, setCart] = useState<CartData | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const c = await api<CartData>("/api/cart");
    setCart(c);
    setCartCount(c.totals.itemCount);
  }, [setCartCount]);

  useEffect(() => {
    load().catch(() => setCart(null));
  }, [load]);

  async function mutate(id: string, fn: () => Promise<unknown>) {
    setBusyId(id);
    try {
      await fn();
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
    setBusyId(null);
  }

  if (!cart)
    return (
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-32" />)}</div>
        <div className="skeleton h-72" />
      </div>
    );

  if (!cart.active.length && !cart.saved.length)
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-blush">
          <ShoppingBag className="size-9 text-rose" strokeWidth={1.4} />
        </span>
        <h2 className="mt-5 font-display text-3xl">Your bag is empty</h2>
        <p className="mt-2 text-ink-soft">Find something you love — new pieces arrive every week.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/products?sort=popular" className="btn-primary">
            Shop best sellers
          </Link>
          <Link href="/wishlist" className="btn-outline">
            View wishlist
          </Link>
        </div>
      </div>
    );

  const t = cart.totals;
  const Line = ({ l }: { l: CartLine }) => (
    <li className={cn("flex gap-3 rounded-[22px] border border-line p-3 sm:gap-5 sm:p-4", busyId === l.id && "opacity-60")} data-testid="cart-line">
      <Link href={`/p/${l.slug}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-2xl bg-mist sm:w-28">
        {l.image && <Image src={l.image} alt={l.name} fill sizes="112px" className="object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/p/${l.slug}`} className="line-clamp-2 font-medium hover:text-champagne-deep">
              {l.name}
            </Link>
            {l.variantLabel && <p className="mt-0.5 text-sm text-ink-soft">{l.variantLabel}</p>}
          </div>
          <button aria-label={`Remove ${l.name}`} onClick={() => mutate(l.id, () => api(`/api/cart/items/${l.id}`, { method: "DELETE" }))} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-mist hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{formatINR(l.price)}</span>
          {l.mrp > l.price && (
            <>
              <span className="text-sm text-muted line-through">{formatINR(l.mrp)}</span>
              <span className="text-sm text-rose">{Math.round(((l.mrp - l.price) / l.mrp) * 100)}% off</span>
            </>
          )}
        </div>
        {l.issue && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-danger">
            <AlertTriangle className="size-4" /> {l.issue}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          {!l.savedForLater ? (
            <div className="flex h-10 items-center rounded-full border border-line">
              <button aria-label="Decrease quantity" disabled={l.quantity <= 1 || busyId === l.id} onClick={() => mutate(l.id, () => api(`/api/cart/items/${l.id}`, { method: "PATCH", json: { quantity: l.quantity - 1 } }))} className="grid size-10 place-items-center rounded-full hover:bg-mist disabled:opacity-40">
                <Minus className="size-3.5" />
              </button>
              <span className="w-7 text-center text-sm font-medium" data-testid="line-qty">
                {l.quantity}
              </span>
              <button aria-label="Increase quantity" disabled={l.quantity >= Math.min(10, l.available) || busyId === l.id} onClick={() => mutate(l.id, () => api(`/api/cart/items/${l.id}`, { method: "PATCH", json: { quantity: l.quantity + 1 } }))} className="grid size-10 place-items-center rounded-full hover:bg-mist disabled:opacity-40">
                <Plus className="size-3.5" />
              </button>
            </div>
          ) : (
            <span />
          )}
          <button onClick={() => mutate(l.id, () => api(`/api/cart/items/${l.id}`, { method: "PATCH", json: { savedForLater: !l.savedForLater } }))} className="text-sm text-ink-soft underline-offset-2 hover:text-ink hover:underline">
            {l.savedForLater ? "Move to bag" : "Save for later"}
          </button>
        </div>
      </div>
    </li>
  );

  return (
    <div className={cn("mt-6 grid items-start gap-6 lg:grid-cols-[1fr_400px] lg:gap-10", cart.active.length > 0 && "pb-24 lg:pb-0")}>
      <div>
        {t.freeShippingRemaining > 0 && cart.active.length > 0 && (
          <div className="mb-4 rounded-2xl bg-mist p-4">
            <p className="flex items-center gap-2 text-sm">
              <Truck className="size-4 text-champagne-deep" /> Add <b>{formatINR(t.freeShippingRemaining)}</b> more for free delivery
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-gradient-to-r from-champagne-light to-champagne" style={{ width: `${Math.min(100, (t.subtotal / cart.freeShippingThreshold) * 100)}%` }} />
            </div>
          </div>
        )}
        <ul className="space-y-3">
          {cart.active.map((l) => (
            <Line key={l.id} l={l} />
          ))}
        </ul>
        {cart.saved.length > 0 && (
          <div className="mt-10">
            <h2 className="mb-3 font-display text-2xl">Saved for later ({cart.saved.length})</h2>
            <ul className="space-y-3">
              {cart.saved.map((l) => (
                <Line key={l.id} l={l} />
              ))}
            </ul>
          </div>
        )}
      </div>
      {cart.active.length > 0 && (
        <aside className="space-y-4 lg:sticky lg:top-32">
          <div className="rounded-[22px] border border-line p-5">
            <CouponBox cart={cart} onChange={load} />
          </div>
          <div className="rounded-[22px] border border-line p-5">
            <h2 className="mb-4 font-display text-2xl">Order summary</h2>
            <OrderSummary cart={cart} />
            {cart.hasIssues && (
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-danger/5 p-3 text-sm text-danger">
                <X className="mt-0.5 size-4 shrink-0" /> Remove or update the items marked above to continue.
              </p>
            )}
            <Link href="/checkout" aria-disabled={cart.hasIssues} className={cn("btn-gold mt-5 h-14 w-full text-[15px]", cart.hasIssues && "pointer-events-none opacity-50")} data-testid="checkout-btn">
              Checkout securely
            </Link>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="size-4 text-success" /> UPI · Cards · Net Banking · Cash on Delivery
            </p>
          </div>
          {/* Phones/tablets: checkout stays one tap away while scrolling the bag. */}
          <div className="glass fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 border-t border-line px-4 py-2.5 md:bottom-0 md:pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden">
            <div className="mx-auto flex max-w-2xl items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold leading-tight">{formatINR(t.total)}</p>
                {t.productSavings + t.couponDiscount > 0 && <p className="text-xs text-success">You save {formatINR(t.productSavings + t.couponDiscount)}</p>}
              </div>
              <Link href="/checkout" aria-disabled={cart.hasIssues} tabIndex={-1} className={cn("btn-gold h-12 px-7", cart.hasIssues && "pointer-events-none opacity-50")}>
                Checkout
              </Link>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
