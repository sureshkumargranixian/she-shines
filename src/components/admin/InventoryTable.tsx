"use client";
import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { adminApi, toast } from "./client";
import { Badge, Empty } from "./ui";

type V = { id: string; sku: string; size: string | null; shade: string | null; color: string | null; stock: number; active: boolean };
type Row = { id: string; name: string; sku: string; stock: number; lowStockAt: number; status: string; images: { url: string }[]; variants: V[] };

export function InventoryTable({ rows, filter, q }: { rows: Row[]; filter: string; q: string }) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState(q);
  const key = (p: string, v?: string) => `${p}:${v || ""}`;
  const count = Object.keys(edits).length;

  function go(params: Record<string, string>) {
    const n = new URLSearchParams({ ...(filter ? { filter } : {}), ...(query ? { q: query } : {}), ...params });
    for (const [k, v] of [...n.entries()]) if (!v) n.delete(k);
    router.push(`/admin/inventory?${n}`);
  }

  async function save() {
    setBusy(true);
    try {
      const items = Object.entries(edits).map(([k, stock]) => {
        const [productId, variantId] = k.split(":");
        return { productId, variantId: variantId || null, stock };
      });
      await adminApi("/api/admin/inventory", { body: { items } });
      toast(`Stock updated for ${items.length} item${items.length === 1 ? "" : "s"}`);
      setEdits({});
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  const input = (k: string, cur: number, low: number, label: string) => {
    const v = edits[k] ?? cur;
    return (
      <input
        type="number"
        min={0}
        aria-label={`Stock for ${label}`}
        value={v}
        onChange={(e) => setEdits((x) => ({ ...x, [k]: Math.max(0, Number(e.target.value) || 0) }))}
        className={cn("w-20 rounded-full border px-3 py-1.5 text-right tabular-nums outline-none focus:border-champagne", k in edits ? "border-champagne bg-champagne-light/30" : "border-line", v === 0 ? "text-danger" : v <= low ? "text-amber-700" : "")}
      />
    );
  };

  return (
    <>
      <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center">
        <form className="relative flex-1" onSubmit={(e) => (e.preventDefault(), go({}))}>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder="Search product or SKU" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search inventory" />
        </form>
        <div className="flex gap-1 rounded-full bg-mist p-1">
          {[["", "All"], ["low", "Low stock"], ["out", "Out of stock"]].map(([f, l]) => (
            <button key={f} onClick={() => go({ filter: f })} className={cn("rounded-full px-3 py-1.5 text-sm", filter === f ? "bg-white font-medium shadow-soft" : "text-ink-soft")}>{l}</button>
          ))}
        </div>
      </div>
      {!rows.length ? (
        <Empty title="Nothing to show" text="No products match this view." />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.images[0] ? <img src={withBase(p.images[0].url)} alt="" className="size-11 rounded-xl object-cover ring-1 ring-line" /> : <span className="size-11 rounded-xl bg-mist" />}
                <div className="min-w-0">
                  <NextLink href={`/admin/products/${p.id}`} className="block truncate font-medium hover:text-champagne-deep">{p.name}</NextLink>
                  <p className="text-xs text-muted">{p.sku} {p.status !== "ACTIVE" && <Badge>{p.status.toLowerCase()}</Badge>}</p>
                </div>
              </div>
              {p.variants.length === 0 ? (
                <div className="flex items-center gap-2 text-sm sm:justify-end">{input(key(p.id), p.stock, p.lowStockAt, p.name)}</div>
              ) : (
                <div className="flex flex-wrap gap-2 sm:max-w-[60%] sm:justify-end">
                  {p.variants.map((v) => {
                    const label = v.size || v.shade || v.color || v.sku;
                    return (
                      <label key={v.id} className={cn("flex items-center gap-2 rounded-full border border-line py-1 pl-3 pr-1 text-sm", !v.active && "opacity-50")}>
                        <span className="max-w-[7rem] truncate text-ink-soft">{label}</span>
                        {input(key(p.id, v.id), v.stock, 3, `${p.name} ${label}`)}
                      </label>
                    );
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {count > 0 && (
        <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
          <span className="mr-auto text-sm text-muted">{count} change{count === 1 ? "" : "s"}</span>
          <button className="btn-ghost btn-sm" onClick={() => setEdits({})}>Discard</button>
          <button className="btn-primary btn-sm" onClick={save} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save stock</button>
        </div>
      )}
    </>
  );
}
