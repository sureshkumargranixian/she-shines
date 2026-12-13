"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, MapPin, Minus, Plus, ShoppingBag, Truck, Zap } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { WishlistButton } from "./ProductCardActions";
import { readLocation } from "./LocationBar";
import { cn, discountPercent, formatINR } from "@/lib/utils";
import { track } from "@/lib/track";

type Variant = { id: string; label: string; stock: number; price: number; mrp: number; kind: "size" | "shade" | "color" };

export function BuyBox({ product, variants, freeShipping }: { product: { id: string; name: string; price: number; mrp: number; stock: number; codAvailable: boolean }; variants: Variant[]; freeShipping: number }) {
  const router = useRouter();
  const { addToCart, toast } = useStore();
  const [variantId, setVariantId] = useState<string | null>(variants.length === 1 ? variants[0].id : null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<"add" | "buy" | null>(null);
  const [pin, setPin] = useState("");
  const [pinResult, setPinResult] = useState<{ ok: boolean; text: string; cod?: boolean } | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [needVariant, setNeedVariant] = useState(false);

  const v = variants.find((x) => x.id === variantId);
  const price = v?.price ?? product.price;
  const mrp = v?.mrp ?? product.mrp;
  const stock = variants.length ? (v ? v.stock : variants.reduce((s, x) => s + x.stock, 0)) : product.stock;
  const off = discountPercent(mrp, price);
  const soldOut = stock <= 0;
  const kind = variants[0]?.kind === "shade" ? "shade" : variants[0]?.kind === "color" ? "colour" : "size";

  useEffect(() => {
    const loc = readLocation();
    if (loc?.pincode) {
      setPin(loc.pincode);
      checkPin(loc.pincode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function checkPin(p = pin) {
    if (!/^[1-9]\d{5}$/.test(p)) return setPinResult({ ok: false, text: "Enter a valid 6-digit PIN code" });
    setPinBusy(true);
    try {
      const r = await api<{ serviceable: boolean; message: string; deliveryDays: number; codAvailable: boolean }>(`/api/location/pincode?pin=${p}`);
      const d = new Date(Date.now() + r.deliveryDays * 86400000).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
      setPinResult(r.serviceable ? { ok: true, text: `Get it by ${d}`, cod: r.codAvailable && product.codAvailable } : { ok: false, text: r.message });
    } catch (e) {
      setPinResult({ ok: false, text: (e as Error).message });
    }
    setPinBusy(false);
  }

  async function add(buyNow: boolean) {
    if (variants.length && !variantId) {
      setNeedVariant(true);
      toast(`Please choose a ${kind}`, "error");
      return;
    }
    setBusy(buyNow ? "buy" : "add");
    const ok = await addToCart(product.id, variantId, qty, { silent: buyNow });
    if (ok) track("add_to_cart", { currency: "INR", value: price * qty, items: [{ item_id: product.id, item_name: product.name, price, quantity: qty }] });
    setBusy(null);
    if (ok && buyNow) router.push("/checkout");
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[1.9rem] font-semibold leading-none">{formatINR(price)}</span>
        {off > 0 && (
          <>
            <span className="text-lg text-muted line-through">MRP {formatINR(mrp)}</span>
            <span className="rounded-full bg-blush px-2.5 py-0.5 text-sm font-medium text-rose">{off}% off</span>
          </>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">Inclusive of all taxes</p>

      {variants.length > 0 && (
        <fieldset className="mt-6">
          <legend className={cn("mb-2.5 text-sm font-medium", needVariant && !variantId && "text-danger")}>
            Choose {kind}
            {v && <span className="font-normal text-ink-soft">: {v.label}</span>}
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((x) => (
              <button
                key={x.id}
                type="button"
                disabled={x.stock <= 0}
                aria-pressed={x.id === variantId}
                onClick={() => {
                  setVariantId(x.id);
                  setNeedVariant(false);
                  setQty(1);
                }}
                className={cn(
                  "relative h-11 min-w-12 rounded-full border px-4 text-sm transition disabled:cursor-not-allowed disabled:text-muted disabled:line-through",
                  x.id === variantId ? "border-ink bg-ink text-white" : "border-line hover:border-ink/40",
                  needVariant && !variantId && "border-danger/50",
                )}
              >
                {x.label}
                {x.stock > 0 && x.stock <= 3 && <span className="absolute -top-2 right-0 rounded-full bg-rose px-1.5 text-[10px] text-white">{x.stock} left</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-6 flex items-center gap-3">
        <div className="flex h-12 items-center rounded-full border border-line">
          <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="grid size-12 place-items-center rounded-full hover:bg-mist disabled:opacity-40">
            <Minus className="size-4" />
          </button>
          <span className="w-8 text-center font-medium" aria-live="polite" aria-label={`Quantity ${qty}`}>
            {qty}
          </span>
          <button type="button" aria-label="Increase quantity" disabled={qty >= Math.min(10, stock)} onClick={() => setQty(qty + 1)} className="grid size-12 place-items-center rounded-full hover:bg-mist disabled:opacity-40">
            <Plus className="size-4" />
          </button>
        </div>
        <p className={cn("text-sm", soldOut ? "text-danger" : stock <= 5 ? "text-rose" : "text-success")}>{soldOut ? "Out of stock" : stock <= 5 ? `Only ${stock} left` : "In stock"}</p>
      </div>

      <div className="mt-5 flex gap-3">
        <button onClick={() => add(false)} disabled={soldOut || busy !== null} className="btn-outline h-14 flex-1 border-ink text-[15px]" data-testid="add-to-cart">
          {busy === "add" ? <Loader2 className="size-5 animate-spin" /> : <ShoppingBag className="size-5" />} Add to bag
        </button>
        <WishlistButton productId={product.id} name={product.name} size="lg" className="size-14" />
      </div>
      <button onClick={() => add(true)} disabled={soldOut || busy !== null} className="btn-gold mt-3 h-14 w-full text-[15px]" data-testid="buy-now">
        {busy === "buy" ? <Loader2 className="size-5 animate-spin" /> : <Zap className="size-5" />} Buy now
      </button>

      <div className="mt-7 rounded-2xl bg-mist p-4">
        <p className="mb-2.5 flex items-center gap-2 text-sm font-medium">
          <MapPin className="size-4 text-champagne-deep" /> Check delivery
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            checkPin();
          }}
        >
          <input aria-label="PIN code" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="Enter PIN code" className="input h-11 bg-white" />
          <button className="btn-primary btn-sm h-11 shrink-0 px-5">{pinBusy ? <Loader2 className="size-4 animate-spin" /> : "Check"}</button>
        </form>
        {pinResult && (
          <p className={cn("mt-2.5 text-sm", pinResult.ok ? "text-success" : "text-danger")}>
            {pinResult.text}
            {pinResult.ok && <span className="text-ink-soft"> · {pinResult.cod ? "Cash on Delivery available" : "Prepaid only"}</span>}
          </p>
        )}
        <p className="mt-3 flex items-center gap-2 text-[13px] text-ink-soft">
          <Truck className="size-4" /> Free delivery on orders above {formatINR(freeShipping)}
        </p>
      </div>
    </div>
  );
}
