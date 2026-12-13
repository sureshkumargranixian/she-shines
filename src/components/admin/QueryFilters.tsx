"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

/** Search box + select filters + optional date range, all kept in the URL. */
export function QueryFilters({ placeholder, selects = [], dates }: { placeholder: string; selects?: { name: string; label: string; options: [string, string][] }[]; dates?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const set = (patch: Record<string, string>) => {
    const n = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) v ? n.set(k, v) : n.delete(k);
    n.delete("page");
    router.push(`${pathname}?${n}`);
  };
  return (
    <div className="mb-4 flex flex-col gap-2 lg:flex-row">
      <form className="relative flex-1" onSubmit={(e) => (e.preventDefault(), set({ q: q.trim() }))}>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input className="input pl-10" placeholder={placeholder} aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div className="flex flex-wrap gap-2">
        {selects.map((s) => (
          <select key={s.name} aria-label={s.label} className="input w-auto" value={sp.get(s.name) || ""} onChange={(e) => set({ [s.name]: e.target.value })}>
            <option value="">{s.label}</option>
            {s.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        {dates && (
          <div className="flex items-center gap-1 rounded-full border border-line bg-white px-3">
            <input type="date" aria-label="From date" className="bg-transparent py-2 text-sm outline-none" value={sp.get("from") || ""} onChange={(e) => set({ from: e.target.value })} />
            <span className="text-muted">–</span>
            <input type="date" aria-label="To date" className="bg-transparent py-2 text-sm outline-none" value={sp.get("to") || ""} onChange={(e) => set({ to: e.target.value })} />
          </div>
        )}
      </div>
    </div>
  );
}
