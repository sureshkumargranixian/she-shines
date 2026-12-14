"use client";

import Image from "@/components/AppImage";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name }: { images: { url: string; alt: string | null }[]; name: string }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [full, setFull] = useState(false);
  const touch = useRef<number | null>(null);
  const n = images.length;
  const go = (x: number) => setI(((x % n) + n) % n);
  if (!n) return <div className="aspect-[4/5] rounded-[var(--radius-hero)] bg-mist" />;

  return (
    <div className="flex flex-col-reverse gap-3 lg:flex-row">
      {n > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto lg:w-20 lg:flex-col">
          {images.map((img, idx) => (
            <button key={img.url + idx} onClick={() => setI(idx)} aria-label={`Show image ${idx + 1}`} aria-current={idx === i} className={cn("relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl border-2 transition lg:w-full", idx === i ? "border-ink" : "border-transparent opacity-70 hover:opacity-100")}>
              <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      <div
        className="relative aspect-[4/5] flex-1 cursor-zoom-in overflow-hidden rounded-[var(--radius-hero)] bg-mist"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
        onClick={() => setFull(true)}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
          touch.current = null;
        }}
      >
        <Image
          src={images[i].url}
          alt={images[i].alt || name}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover transition-transform duration-200"
          style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
        <span className="glass pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-ink">
          <Expand className="size-3.5" /> <span className="hidden sm:inline">Hover to zoom ·</span> Tap to enlarge
        </span>
        {n > 1 && (
          <div className="absolute bottom-3 left-3 flex gap-1 lg:hidden">
            {images.map((_, idx) => (
              <span key={idx} className={cn("h-1.5 rounded-full transition-all", idx === i ? "w-5 bg-ink" : "w-1.5 bg-ink/30")} />
            ))}
          </div>
        )}
      </div>
      {full && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" role="dialog" aria-modal="true" aria-label="Image viewer">
          <button aria-label="Close" onClick={() => setFull(false)} className="absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <X className="size-6" />
          </button>
          {n > 1 && (
            <>
              <button aria-label="Previous image" onClick={() => go(i - 1)} className="absolute left-4 z-10 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronLeft className="size-6" />
              </button>
              <button aria-label="Next image" onClick={() => go(i + 1)} className="absolute right-4 z-10 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronRight className="size-6" />
              </button>
            </>
          )}
          <div className="relative h-[86vh] w-[92vw]">
            <Image src={images[i].url} alt={images[i].alt || name} fill sizes="92vw" className="object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
