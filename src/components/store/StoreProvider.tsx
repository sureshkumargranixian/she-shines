"use client";

import { withBase } from "@/lib/base-path";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

type Customer = { id: string; name: string | null; phone: string } | null;
type Toast = { id: number; kind: "success" | "error"; text: string; action?: { label: string; href: string } };

type StoreCtx = {
  ready: boolean;
  customer: Customer;
  cartCount: number;
  wishlist: Set<string>;
  refresh: () => Promise<void>;
  addToCart: (productId: string, variantId?: string | null, quantity?: number, opts?: { silent?: boolean }) => Promise<boolean>;
  toggleWishlist: (productId: string, name?: string) => Promise<void>;
  toast: (text: string, kind?: Toast["kind"], action?: Toast["action"]) => void;
  setCartCount: (n: number) => void;
};

const Ctx = createContext<StoreCtx | null>(null);
const LOCAL_WISHLIST = "ss_wishlist";

function readLocal(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_WISHLIST) || "[]");
  } catch {
    return [];
  }
}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(withBase(url), {
    ...init,
    headers: { ...(init?.json !== undefined ? { "content-type": "application/json" } : {}), ...(init?.headers || {}) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((data as { error?: string }).error || "Something went wrong"), { status: res.status, data });
  return data as T;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [customer, setCustomer] = useState<Customer>(null);
  const [cartCount, setCartCount] = useState(0);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((text: string, kind: Toast["kind"] = "success", action?: Toast["action"]) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, kind, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const s = await api<{ customer: Customer; cartCount: number; wishlist: string[] }>("/api/session");
      setCustomer(s.customer);
      setCartCount(s.cartCount);
      if (s.customer) {
        const local = readLocal();
        if (local.length) {
          // Merge guest wishlist into the account after login
          const merged = await api<{ wishlist: string[] }>("/api/wishlist/merge", { method: "POST", json: { productIds: local } }).catch(() => null);
          localStorage.removeItem(LOCAL_WISHLIST);
          setWishlist(new Set(merged?.wishlist ?? s.wishlist));
        } else setWishlist(new Set(s.wishlist));
      } else {
        setWishlist(new Set(readLocal()));
      }
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addToCart = useCallback(
    async (productId: string, variantId?: string | null, quantity = 1, opts?: { silent?: boolean }) => {
      try {
        const r = await api<{ cartCount: number }>("/api/cart", { method: "POST", json: { productId, variantId: variantId || null, quantity } });
        setCartCount(r.cartCount);
        if (!opts?.silent) toast("Added to your bag", "success", { label: "Checkout", href: "/checkout" });
        return true;
      } catch (e) {
        toast((e as Error).message, "error");
        return false;
      }
    },
    [toast],
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const has = wishlist.has(productId);
      const next = new Set(wishlist);
      if (has) next.delete(productId);
      else next.add(productId);
      setWishlist(next);
      if (customer) {
        try {
          await api("/api/wishlist", { method: has ? "DELETE" : "POST", json: { productId } });
        } catch (e) {
          setWishlist(wishlist);
          toast((e as Error).message, "error");
          return;
        }
      } else {
        localStorage.setItem(LOCAL_WISHLIST, JSON.stringify([...next]));
      }
      toast(has ? "Removed from wishlist" : "Saved to wishlist", "success", has ? undefined : { label: "View", href: "/wishlist" });
    },
    [wishlist, customer, toast],
  );

  const value = useMemo(
    () => ({ ready, customer, cartCount, wishlist, refresh, addToCart, toggleWishlist, toast, setCartCount }),
    [ready, customer, cartCount, wishlist, refresh, addToCart, toggleWishlist, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex flex-col items-center gap-2 px-4 md:bottom-8">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto animate-shine-in flex w-full max-w-sm items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lift">
            {t.kind === "success" ? <CheckCircle2 className="size-5 shrink-0 text-champagne" /> : <AlertCircle className="size-5 shrink-0 text-blush-deep" />}
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <a href={withBase(t.action.href)} className="font-medium text-champagne underline-offset-2 hover:underline">
                {t.action.label}
              </a>
            )}
            <button aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-white/60 hover:text-white">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
