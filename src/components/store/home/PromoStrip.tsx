"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { safeHref } from "@/lib/utils";

type Msg = { id: string; text: string; link: string | null; bgColor: string; textColor: string };

export function PromoStrip({ messages }: { messages: Msg[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % messages.length), 4500);
    return () => clearInterval(t);
  }, [messages.length]);
  if (!messages.length) return null;
  const m = messages[i];
  const inner = <span key={m.id} className="animate-shine-in block truncate">{m.text}</span>;
  return (
    <div className="transition-colors duration-500" style={{ background: m.bgColor, color: m.textColor }}>
      <div className="container-x flex h-10 items-center justify-center gap-2 text-[13px] font-medium tracking-wide">
        {messages.length > 1 && (
          <button aria-label="Previous offer" className="opacity-70 hover:opacity-100" onClick={() => setI((i - 1 + messages.length) % messages.length)}>
            <ChevronLeft className="size-4" />
          </button>
        )}
        <div className="min-w-0 flex-1 text-center sm:flex-none" aria-live="polite">
          {m.link ? <Link href={safeHref(m.link)} className="underline-offset-4 hover:underline">{inner}</Link> : inner}
        </div>
        {messages.length > 1 && (
          <button aria-label="Next offer" className="opacity-70 hover:opacity-100" onClick={() => setI((i + 1) % messages.length)}>
            <ChevronRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
