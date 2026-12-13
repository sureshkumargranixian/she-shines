"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function RailScroller({ children, gap = "gap-3 sm:gap-5" }: { children: React.ReactNode; gap?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });
  const btn = "absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-white/95 shadow-lift backdrop-blur transition hover:bg-white md:grid";
  return (
    <div className="relative">
      <div ref={ref} className={`no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:px-0 ${gap}`}>
        {children}
      </div>
      {!edges.start && (
        <button aria-label="Scroll left" onClick={() => scroll(-1)} className={`${btn} -left-5`}>
          <ChevronLeft className="size-5" />
        </button>
      )}
      {!edges.end && (
        <button aria-label="Scroll right" onClick={() => scroll(1)} className={`${btn} -right-5`}>
          <ChevronRight className="size-5" />
        </button>
      )}
    </div>
  );
}
