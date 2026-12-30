"use client";

import { withBase } from "@/lib/base-path";
import Image from "@/components/AppImage";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { cn, safeHref } from "@/lib/utils";
import { Kinetic } from "../Kinetic";

type Slide = { id: string; title: string; subtitle: string | null; buttonLabel: string | null; link: string | null; desktopImage: string; mobileImage: string | null; textColor: string };
type Cat = { id: string; name: string; slug: string };

/** Where each card sits in the 3D deck, by its distance from the front card. */
function cardPose(k: number, n: number) {
  if (k === 0) return { transform: "translate3d(0,0,0) rotateY(-7deg)", opacity: 1, filter: "none", z: 30 };
  if (k === n - 1 && n > 2) return { transform: "translate3d(-22%,8%,-260px) rotateY(10deg) rotateZ(-6deg)", opacity: 0, filter: "blur(4px)", z: 0 };
  if (k === 1) return { transform: "translate3d(15%,-5%,-140px) rotateY(-16deg) rotateZ(4deg)", opacity: 0.92, filter: "saturate(.9)", z: 20 };
  if (k === 2) return { transform: "translate3d(28%,-10%,-280px) rotateY(-22deg) rotateZ(8deg)", opacity: 0.65, filter: "saturate(.8) blur(1px)", z: 10 };
  return { transform: "translate3d(36%,-14%,-380px) rotateY(-24deg) rotateZ(10deg)", opacity: 0, filter: "blur(4px)", z: 0 };
}

export function HeroCarousel({ slides, interval = 5, categories = [] }: { slides: Slide[]; interval?: number; categories?: Cat[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const n = slides.length;
  const go = useCallback((x: number) => setI(((x % n) + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), Math.max(3, interval) * 1000);
    return () => clearInterval(t);
  }, [n, paused, interval]);

  // Tilt the deck toward a mouse pointer (not on touch, not with reduced motion).
  const tilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !stage.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5;
    const dy = (e.clientY - r.top) / r.height - 0.5;
    stage.current.style.setProperty("--ty", `${dx * 18}deg`);
    stage.current.style.setProperty("--tx", `${-dy * 14}deg`);
  };
  const untilt = () => {
    stage.current?.style.setProperty("--ty", "0deg");
    stage.current?.style.setProperty("--tx", "0deg");
  };

  if (!n) return null;
  const s = slides[i];
  const next = slides[(i + 1) % n];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured offers"
      className="pt-4 sm:pt-6"
      // Slide text for the static browsing copy, which runs without React
      data-slides={JSON.stringify(slides.map((x) => ({ title: x.title, subtitle: x.subtitle, buttonLabel: x.buttonLabel, link: x.link })))}
    >
      <div className="container-x">
        <div
          className="mesh relative overflow-hidden rounded-[var(--radius-hero)] shadow-soft ring-1 ring-white/70"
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
          <span aria-hidden className="orb -left-16 top-10 size-56 bg-blush-deep/70" />
          <span aria-hidden className="orb -right-10 bottom-0 size-64 bg-champagne/50 [animation-delay:-6s]" />

          <div className="relative grid items-center gap-2 px-4 pb-6 pt-8 sm:px-10 sm:pb-10 md:grid-cols-[1fr_1fr] md:gap-8 md:py-12 lg:px-16 lg:py-14">
            {/* 3D deck */}
            <div className="deck relative mx-auto aspect-[4/5] w-[min(60vw,300px)] md:order-2 md:w-[min(100%,420px)]" onPointerMove={tilt} onPointerLeave={untilt}>
              <div ref={stage} className="deck-stage absolute inset-0">
                <div className="deck-float absolute inset-0">
                  {slides.map((sl, idx) => {
                    const k = (idx - i + n) % n;
                    const pose = cardPose(k, n);
                    const front = k === 0;
                    return (
                      <div key={sl.id} aria-hidden={!front} className={cn("deck-card", !front && "pointer-events-none")} style={{ transform: pose.transform, opacity: pose.opacity, filter: pose.filter, zIndex: pose.z }}>
                        <Link href={safeHref(sl.link)} tabIndex={front ? 0 : -1} aria-label={sl.title} className="group absolute inset-0 overflow-hidden rounded-[26px] bg-mist shadow-lift ring-1 ring-white/70">
                          <picture>
                            {sl.mobileImage && <source media="(max-width: 767px)" srcSet={withBase(sl.mobileImage)} />}
                            <Image src={sl.mobileImage || sl.desktopImage} alt="" fill priority={idx === 0} sizes="(max-width: 768px) 70vw, 420px" className="object-cover transition duration-[1.2s] ease-out group-hover:scale-105" />
                          </picture>
                          <span className="absolute inset-0 bg-gradient-to-tr from-black/25 via-transparent to-white/25" />
                        </Link>
                      </div>
                    );
                  })}
                  <span aria-hidden className="depth glass-panel absolute -right-3 -top-3 grid size-12 place-items-center rounded-full text-champagne-deep sm:-right-5 sm:-top-5 sm:size-14" style={{ ["--z" as string]: "120px" }}>
                    <Sparkles className="size-5 sm:size-6" strokeWidth={1.6} />
                  </span>
                  {n > 1 && (
                    <button
                      type="button"
                      onClick={() => go(i + 1)}
                      className="depth glass-panel absolute -bottom-4 -left-4 flex max-w-[78%] items-center gap-2.5 rounded-full p-1.5 pr-4 text-left transition hover:bg-white/80 sm:-left-8"
                      style={{ ["--z" as string]: "90px" }}
                      aria-label={`Next: ${next.title}`}
                    >
                      <span className="relative size-9 shrink-0 overflow-hidden rounded-full ring-2 ring-white">
                        <Image src={next.mobileImage || next.desktopImage} alt="" fill sizes="40px" className="object-cover" />
                      </span>
                      <span className="min-w-0 leading-tight">
                        <span className="block text-[10.5px] text-muted">Up next</span>
                        <span className="block truncate text-[12.5px] font-medium text-ink">{next.title}</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Text on frosted glass */}
            <div className="glass-panel relative z-10 mt-6 rounded-[26px] p-5 sm:p-8 md:order-1 md:mt-0 lg:p-10">
              <p className="text-[12px] font-medium tracking-[0.18em] text-champagne-deep" aria-live="polite">
                {String(i + 1).padStart(2, "0")} <span className="text-muted">/ {String(n).padStart(2, "0")}</span>
              </p>
              <p className="mt-3 font-display text-[2rem] leading-[1.04] text-ink sm:text-5xl lg:text-[3.6rem]">
                <Kinetic key={s.id} text={s.title} />
              </p>
              {s.subtitle && (
                <p key={`${s.id}-sub`} className="animate-shine-in mt-3 max-w-md text-[15px] text-ink-soft [animation-delay:.25s] sm:text-lg">
                  {s.subtitle}
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href={safeHref(s.link)} className="btn-primary">
                  {s.buttonLabel || "Shop now"}
                </Link>
                {n > 1 && (
                  <div className="flex items-center gap-2">
                    <button aria-label="Previous slide" onClick={() => go(i - 1)} className="glass grid size-11 place-items-center rounded-full border border-white/70 text-ink shadow-soft transition hover:bg-white active:scale-90">
                      <ChevronLeft className="size-5" />
                    </button>
                    <button aria-label="Next slide" onClick={() => go(i + 1)} className="glass grid size-11 place-items-center rounded-full border border-white/70 text-ink shadow-soft transition hover:bg-white active:scale-90">
                      <ChevronRight className="size-5" />
                    </button>
                  </div>
                )}
              </div>
              {n > 1 && (
                <div className="mt-6 flex gap-1.5">
                  {slides.map((sl, idx) => (
                    <button key={sl.id} aria-label={`Go to slide ${idx + 1}`} aria-current={idx === i} onClick={() => go(idx)} className="group relative h-1.5 flex-1 max-w-14 overflow-hidden rounded-full bg-ink/10">
                      <span className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-500", idx === i ? "w-full bg-ink" : idx < i ? "w-full bg-ink/35" : "w-0 bg-ink/50 group-hover:w-1/3")} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Kinetic band of category names */}
      {categories.length > 0 && (
        <nav aria-label="Categories" className="marquee mt-6 overflow-hidden sm:mt-8">
          <div className="marquee-track py-1">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
                {categories.map((c, idx) => (
                  <Fragment key={c.id}>
                    <Link href={`/c/${c.slug}`} tabIndex={copy === 1 ? -1 : 0} className={cn("whitespace-nowrap px-5 font-display text-[2rem] leading-none transition hover:text-champagne-deep sm:px-8 sm:text-[3.25rem]", idx % 2 ? "text-outline hover:[-webkit-text-stroke:1px_#8c6a35]" : "text-ink")}>
                      {c.name}
                    </Link>
                    <span aria-hidden className="text-xl text-champagne sm:text-2xl">✦</span>
                  </Fragment>
                ))}
              </div>
            ))}
          </div>
        </nav>
      )}
    </section>
  );
}
