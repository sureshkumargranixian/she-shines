"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

const PRESETS = [
  ["today", "Today"],
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
  ["365d", "12 months"],
] as const;

export function RangePicker({ current }: { current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [from, setFrom] = useState(sp.get("from") || "");
  const [to, setTo] = useState(sp.get("to") || "");
  const go = (params: Record<string, string>) => {
    const next = new URLSearchParams(sp.toString());
    ["range", "from", "to"].forEach((k) => next.delete(k));
    Object.entries(params).forEach(([k, v]) => next.set(k, v));
    router.push(`${pathname}?${next}`);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-full border border-line bg-white p-1 shadow-soft" role="group" aria-label="Date range">
        {PRESETS.map(([k, l]) => (
          <button key={k} onClick={() => go({ range: k })} aria-pressed={current === k} className={cn("rounded-full px-3 py-1.5 text-sm transition-colors", current === k ? "bg-ink text-white" : "text-ink-soft hover:bg-mist")}>
            {l}
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-1 rounded-full border border-line bg-white p-1 pl-3 shadow-soft"
        onSubmit={(e) => {
          e.preventDefault();
          if (from && to) go({ from, to });
        }}
      >
        <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className="bg-transparent text-sm outline-none" />
        <span className="text-muted">–</span>
        <input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className="bg-transparent text-sm outline-none" />
        <button className={cn("rounded-full px-3 py-1.5 text-sm", current === "custom" ? "bg-ink text-white" : "bg-mist hover:bg-line")}>Apply</button>
      </form>
    </div>
  );
}
