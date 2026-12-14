"use client";

import { withBase } from "@/lib/base-path";
import Image from "@/components/AppImage";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn, safeHref } from "@/lib/utils";

type Slide = { id: string; title: string; subtitle: string | null; buttonLabel: string | null; link: string | null; desktopImage: string; mobileImage: string | null; textColor: string };

export function HeroCarousel({ slides, interval = 5 }: { slides: Slide[]; interval?: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const n = slides.length;
  const go = useCallback((x: number) => setI(((x % n) + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), Math.max(3, interval) * 1000);
    return () => clearInterval(t);
  }, [n, paused, interval]);

  if (!n) return null;
  return (
    <section aria-roledescription="carousel" aria-label="Featured offers" className="container-x pt-4 sm:pt-6">
      <div
        className="relative overflow-hidden rounded-[var(--radius-hero)] bg-mist shadow-soft"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
          touch.current = null;
        }}
      >
        <div className="relative aspect-[4/5] sm:aspect-[16/8] lg:aspect-[1920/700]">
          {slides.map((s, idx) => {
            const light = s.textColor !== "dark";
            return (
              <div key={s.id} aria-hidden={idx !== i} className={cn("absolute inset-0 transition-opacity duration-700", idx === i ? "opacity-100" : "pointer-events-none opacity-0")}>
                <Link href={safeHref(s.link)} tabIndex={idx === i ? 0 : -1} className="absolute inset-0" aria-label={s.title}>
                  <picture>
                    {s.mobileImage && <source media="(max-width: 639px)" srcSet={withBase(s.mobileImage)} />}
                    <Image src={s.desktopImage} alt="" fill priority={idx === 0} sizes="(max-width: 1320px) 100vw, 1320px" className={cn("object-cover transition-transform duration-[6000ms] ease-out", idx === i && "scale-[1.03]")} />
                  </picture>
                  <span className={cn("absolute inset-0", light ? "bg-gradient-to-t from-black/70 via-black/25 to-transparent sm:bg-gradient-to-r sm:from-black/70 sm:via-black/35" : "bg-gradient-to-r from-white/80 via-white/30 to-transparent")} />
                  <span className={cn("absolute inset-x-0 bottom-0 flex flex-col items-start p-6 pb-12 sm:inset-y-0 sm:left-0 sm:right-auto sm:max-w-2xl sm:justify-center sm:px-20 sm:py-12 lg:px-24", light ? "text-white [text-shadow:0_1px_14px_rgba(0,0,0,.35)]" : "text-ink")}>
                    <span className="font-display text-[2rem] leading-[1.05] sm:text-5xl lg:text-[3.6rem]">{s.title}</span>
                    {s.subtitle && <span className={cn("mt-3 max-w-md text-[15px] sm:text-lg", light ? "text-white/85" : "text-ink-soft")}>{s.subtitle}</span>}
                    {s.buttonLabel && <span className={cn("mt-6", light ? "btn bg-white text-ink hover:bg-blush" : "btn-primary")}>{s.buttonLabel}</span>}
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
        {n > 1 && (
          <>
            <button aria-label="Previous slide" onClick={() => go(i - 1)} className="glass absolute left-4 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full text-ink shadow-soft transition hover:bg-white sm:grid">
              <ChevronLeft className="size-5" />
            </button>
            <button aria-label="Next slide" onClick={() => go(i + 1)} className="glass absolute right-4 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full text-ink shadow-soft transition hover:bg-white sm:grid">
              <ChevronRight className="size-5" />
            </button>
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/25 px-2.5 py-1.5 backdrop-blur">
              {slides.map((s, idx) => (
                <button key={s.id} aria-label={`Go to slide ${idx + 1}`} aria-current={idx === i} onClick={() => go(idx)} className={cn("h-1.5 rounded-full transition-all duration-300", idx === i ? "w-6 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80")} />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
