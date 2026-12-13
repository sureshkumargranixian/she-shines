"use client";
import { useState } from "react";
import { formatINR } from "@/lib/utils";

/** Chart mark colour (validated: lightness, chroma, ≥3:1 contrast on white). */
export const MARK = "#a8742a";

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * p;
}
function compact(v: number) {
  if (v >= 100000) return `₹${(v / 100000).toFixed(v % 100000 ? 1 : 0)}L`;
  if (v >= 10000) return `₹${Math.round(v / 1000)}K`;
  return `₹${v.toLocaleString("en-IN")}`;
}

export type ColumnDatum = { key: string; label: string; value: number; detail?: string };

/** Single-series column chart: revenue over time. Hover/focus shows a tooltip; a table view is included. */
export function ColumnChart({ data, title, height = 220 }: { data: ColumnDatum[]; title: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));

  return (
    <figure>
      <figcaption className="sr-only">{title}</figcaption>
      <div className="flex gap-3">
        <div className="relative w-12 shrink-0 text-right text-[0.7rem] text-muted tabular-nums" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (t / max) * 100}%` }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {ticks.map((t) => (
              <div key={t} aria-hidden className="absolute inset-x-0 h-px bg-line" style={{ top: `${100 - (t / max) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end justify-around gap-[2px]" onMouseLeave={() => setHover(null)}>
              {data.map((d, i) => (
                <button
                  key={d.key}
                  type="button"
                  className="group relative flex h-full max-w-6 flex-1 items-end justify-center outline-none"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  aria-label={`${d.label}: ${formatINR(d.value)}${d.detail ? ", " + d.detail : ""}`}
                >
                  <span
                    className="block w-full rounded-t-[4px] transition-opacity"
                    style={{ height: `${Math.max(d.value ? 1.5 : 0, (d.value / max) * 100)}%`, background: MARK, opacity: hover === null || hover === i ? 1 : 0.45 }}
                  />
                </button>
              ))}
            </div>
            {hover !== null && data[hover] && (
              <div
                role="status"
                className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-lift"
                style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}
              >
                <p className="text-white/70">{data[hover].label}</p>
                <p className="text-sm font-medium">{formatINR(data[hover].value)}</p>
                {data[hover].detail && <p className="text-white/70">{data[hover].detail}</p>}
              </div>
            )}
          </div>
          <div className="mt-2 flex justify-around gap-[2px] text-[0.7rem] text-muted" aria-hidden>
            {data.map((d, i) => (
              <span key={d.key} className="max-w-6 flex-1 overflow-visible whitespace-nowrap text-center">
                {i % labelEvery === 0 ? d.label.split(" ").slice(0, 2).join(" ") : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-muted hover:text-ink">Show as table</summary>
        <div className="mt-2 max-h-60 overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-mist text-muted">
              <tr><th className="px-3 py-1.5 font-medium">Period</th><th className="px-3 py-1.5 text-right font-medium">Revenue</th><th className="px-3 py-1.5 text-right font-medium">Details</th></tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.key} className="border-t border-line"><td className="px-3 py-1.5">{d.label}</td><td className="px-3 py-1.5 text-right tabular-nums">{formatINR(d.value)}</td><td className="px-3 py-1.5 text-right text-muted">{d.detail}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Horizontal bars for ranked magnitudes (e.g. category sales). Value labelled at the tip. */
export function BarList({ data, format = "money" }: { data: { name: string; value: number; detail?: string }[]; format?: "money" | "number" }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">No sales in this period yet.</p>;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.name} className="group" title={d.detail}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{d.name}</span>
            <span className="shrink-0 tabular-nums text-ink-soft">{format === "money" ? formatINR(d.value) : d.value.toLocaleString("en-IN")}</span>
          </div>
          <div className="h-2.5 rounded-full bg-mist">
            <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (d.value / max) * 100)}%`, background: MARK }} />
          </div>
          {d.detail && <p className="mt-0.5 text-xs text-muted">{d.detail}</p>}
        </li>
      ))}
    </ul>
  );
}
