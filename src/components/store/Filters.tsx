"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Check, ChevronDown, Loader2, SlidersHorizontal, X } from "lucide-react";
import { cn, formatINR } from "@/lib/utils";

type Facet = { key: string; label: string; options: { value: string; count: number; label?: string }[] };
const SORTS = [
  { value: "popular", label: "Popularity" },
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "discount", label: "Highest discount" },
];

export function FiltersBar({ facets, total, sort, priceRange, hasDiscounts }: { facets: Facet[]; total: number; sort: string; priceRange: { min: number; max: number }; hasDiscounts: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(sp.get("min") || "");
  const [max, setMax] = useState(sp.get("max") || "");

  useEffect(() => {
    setMin(sp.get("min") || "");
    setMax(sp.get("max") || "");
  }, [sp]);

  const selected = (key: string) => (sp.get(key) || "").split(",").filter(Boolean);
  function update(mut: (p: URLSearchParams) => void) {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    p.delete("page");
    start(() => router.push(`${pathname}?${p.toString()}`, { scroll: false }));
  }
  function toggle(key: string, value: string) {
    update((p) => {
      const cur = selected(key);
      const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      if (next.length) p.set(key, next.join(","));
      else p.delete(key);
    });
  }
  const activeChips: { key: string; value: string; label: string }[] = [];
  for (const f of facets) for (const v of selected(f.key)) activeChips.push({ key: f.key, value: v, label: f.options.find((o) => o.value === v)?.label || v });
  if (sp.get("availability")) activeChips.push({ key: "availability", value: "in-stock", label: "In stock" });
  if (sp.get("discount")) activeChips.push({ key: "discount", value: sp.get("discount")!, label: `${sp.get("discount")}%+ off` });
  if (sp.get("min") || sp.get("max")) activeChips.push({ key: "price", value: "", label: `${sp.get("min") ? formatINR(+sp.get("min")!) : "₹0"} – ${sp.get("max") ? formatINR(+sp.get("max")!) : "any"}` });

  const panel = (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">Price</legend>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update((p) => {
              if (min) p.set("min", min);
              else p.delete("min");
              if (max) p.set("max", max);
              else p.delete("max");
            });
            setOpen(false);
          }}
        >
          <input aria-label="Minimum price" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} placeholder={`₹${priceRange.min}`} className="input h-10" />
          <span className="text-muted">–</span>
          <input aria-label="Maximum price" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder={`₹${priceRange.max}`} className="input h-10" />
          <button className="btn-primary btn-sm h-10 shrink-0">Go</button>
        </form>
      </fieldset>
      {facets.map((f) => (
        <fieldset key={f.key}>
          <legend className="mb-2.5 text-sm font-medium">{f.label}</legend>
          <div className="flex flex-wrap gap-2">
            {f.options.slice(0, 18).map((o) => {
              const on = selected(f.key).includes(o.value);
              return (
                <button key={o.value} type="button" aria-pressed={on} onClick={() => toggle(f.key, o.value)} className={cn("chip", on && "chip-active")}>
                  {on && <Check className="size-3.5" />}
                  {o.label || o.value} <span className={on ? "text-white/60" : "text-muted"}>{o.count}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {hasDiscounts && (
        <fieldset>
          <legend className="mb-2.5 text-sm font-medium">Discount</legend>
          <div className="flex flex-wrap gap-2">
            {["10", "20", "30", "40", "50"].map((d) => {
              const on = sp.get("discount") === d;
              return (
                <button key={d} type="button" aria-pressed={on} onClick={() => update((p) => (on ? p.delete("discount") : p.set("discount", d)))} className={cn("chip", on && "chip-active")}>
                  {d}% or more
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-2.5 text-sm font-medium">Availability</legend>
        <button type="button" aria-pressed={!!sp.get("availability")} onClick={() => update((p) => (p.get("availability") ? p.delete("availability") : p.set("availability", "in-stock")))} className={cn("chip", sp.get("availability") && "chip-active")}>
          In stock only
        </button>
      </fieldset>
    </div>
  );

  return (
    <div className="sticky top-[120px] z-30 -mx-4 border-b border-line bg-white/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-[116px] lg:mx-0 lg:px-0">
      <div className="flex items-center gap-2">
        <button onClick={() => setOpen(true)} className="chip h-10 shrink-0 border-ink/20 text-ink">
          <SlidersHorizontal className="size-4" /> Filters {activeChips.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-ink text-[11px] text-white">{activeChips.length}</span>}
        </button>
        <div className="no-scrollbar hidden flex-1 gap-2 overflow-x-auto sm:flex">
          {activeChips.map((c) => (
            <button key={c.key + c.value} onClick={() => (c.key === "price" ? update((p) => { p.delete("min"); p.delete("max"); }) : c.key === "availability" || c.key === "discount" ? update((p) => p.delete(c.key)) : toggle(c.key, c.value))} className="chip h-10 shrink-0 bg-mist">
              {c.label} <X className="size-3.5" />
            </button>
          ))}
        </div>
        <span className="ml-auto hidden text-sm text-muted sm:inline">{pending ? <Loader2 className="size-4 animate-spin" /> : `${total} products`}</span>
        <label className="relative ml-auto sm:ml-0">
          <span className="sr-only">Sort by</span>
          <select value={sort} onChange={(e) => update((p) => p.set("sort", e.target.value))} className="h-10 appearance-none rounded-full border border-line bg-white pl-4 pr-9 text-sm outline-none focus:border-champagne">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                Sort: {s.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" />
        </label>
      </div>
      {open && (
        <div className="fixed inset-0 z-[95] flex justify-end" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-full max-w-md flex-col bg-white shadow-lift animate-shine-in">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <h2 className="font-display text-2xl">Filters</h2>
              <button aria-label="Close filters" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-mist">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{panel}</div>
            <div className="flex gap-3 border-t border-line p-4">
              <button className="btn-outline flex-1" onClick={() => { start(() => router.push(pathname + (sp.get("q") ? `?q=${encodeURIComponent(sp.get("q")!)}` : ""), { scroll: false })); setOpen(false); }}>
                Clear all
              </button>
              <button className="btn-primary flex-1" onClick={() => setOpen(false)}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : `Show ${total} products`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
