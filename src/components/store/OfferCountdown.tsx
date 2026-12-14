"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/utils";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Counts down to a real offer end time. When it reaches zero the page refreshes and the
 * server shows the new price — the timer never resets or loops.
 */
export function OfferCountdown({ endsAt, variant = "full", afterPrice, className }: { endsAt: string; variant?: "full" | "compact"; afterPrice?: string | null; className?: string }) {
  const router = useRouter();
  const end = new Date(endsAt).getTime();
  const [now, setNow] = useState<number | null>(null);
  const refreshed = useRef(false);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), variant === "full" ? 1000 : 30000);
    return () => clearInterval(t);
  }, [variant]);

  useEffect(() => {
    if (now !== null && now >= end && !refreshed.current && variant === "full") {
      refreshed.current = true;
      router.refresh();
    }
  }, [now, end, router, variant]);

  const left = now === null ? null : end - now;
  const { d, h, m, s } = parts(left ?? 0);

  if (variant === "compact") {
    if (left !== null && left <= 0) return null;
    return (
      <p className={cn("flex items-center gap-1 text-[12px] font-medium text-rose", className)}>
        <Timer className="size-3.5 shrink-0" />
        <span suppressHydrationWarning>{left === null ? "Limited-time price" : d > 0 ? `Ends in ${d}d ${h}h` : h > 0 ? `Ends in ${h}h ${m}m` : `Ends in ${Math.max(1, m)}m`}</span>
      </p>
    );
  }

  if (left !== null && left <= 0) return <p className={cn("rounded-2xl bg-mist px-4 py-3 text-sm text-ink-soft", className)}>This offer has ended — updating the price…</p>;

  const cells = (d > 0 ? [[d, "days"], [h, "hrs"], [m, "min"]] : [[h, "hrs"], [m, "min"], [s, "sec"]]) as [number, string][];
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-gradient-to-r from-blush to-champagne-light/70 px-4 py-3", className)} role="timer" aria-live="off">
      <Timer className="size-5 shrink-0 text-rose" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">Offer ends in</p>
        {afterPrice && <p className="text-xs text-ink-soft">Price goes to {afterPrice} after that</p>}
      </div>
      <div className="flex gap-1.5" suppressHydrationWarning>
        {cells.map(([v, label]) => (
          <span key={label} className="grid min-w-11 place-items-center rounded-xl bg-white/80 px-1.5 py-1 shadow-soft">
            <span className="text-base font-semibold tabular-nums leading-tight" suppressHydrationWarning>{left === null ? "--" : pad(v)}</span>
            <span className="text-[10px] text-muted">{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
