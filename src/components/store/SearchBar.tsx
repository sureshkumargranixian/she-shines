"use client";

import { appFetch } from "@/lib/base-path";
import Image from "@/components/AppImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Clock, Search, TrendingUp, X } from "lucide-react";
import { formatINR } from "@/lib/utils";

type Suggest = {
  products: { id: string; name: string; slug: string; sku: string; price: number; image: string | null; category: string }[];
  categories: { name: string; slug: string }[];
  brands: { name: string; slug: string }[];
};

const RECENT_KEY = "ss_recent_searches";

export function SearchBar({ placeholder, popular, showRecent }: { placeholder: string; popular: string[]; showRecent: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Suggest | null>(null);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
    } catch {}
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setData(null);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await appFetch(`/api/search/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        setData(await res.json());
      } catch {}
      setLoading(false);
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function go(term: string) {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    setOpen(false);
    setQ(t);
    router.push(`/search?q=${encodeURIComponent(t)}`);
  }

  const productLinks = data?.products ?? [];
  const showEmpty = q.trim().length < 2;

  return (
    <div ref={boxRef} className="relative w-full md:max-w-[560px]">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && productLinks[active]) {
            setOpen(false);
            router.push(`/p/${productLinks[active].slug}`);
          } else go(q);
        }}
      >
        <label htmlFor={`${listId}-input`} className="sr-only">
          Search products
        </label>
        <div className="group relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <input
            id={`${listId}-input`}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, productLinks.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, -1));
              }
            }}
            placeholder={placeholder}
            autoComplete="off"
            enterKeyHint="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            className="h-11 w-full rounded-full border border-transparent bg-mist pl-11 pr-10 text-[15px] outline-none transition placeholder:text-muted focus:border-champagne/60 focus:bg-white focus:ring-4 focus:ring-champagne/15"
          />
          {q && (
            <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-line">
              <X className="size-4" />
            </button>
          )}
        </div>
      </form>

      {open && (
        <div id={listId} className="absolute left-0 right-0 top-[calc(100%+8px)] z-[60] max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-lift animate-fade">
          {showEmpty ? (
            <div className="p-2">
              {showRecent && recent.length > 0 && (
                <div className="mb-3">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-xs font-medium text-muted">Recent searches</p>
                    <button
                      className="text-xs text-muted hover:text-ink"
                      onClick={() => {
                        localStorage.removeItem(RECENT_KEY);
                        setRecent([]);
                      }}
                    >
                      Clear
                    </button>
                  </div>
                  <ul>
                    {recent.map((r) => (
                      <li key={r}>
                        <button onClick={() => go(r)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-mist">
                          <Clock className="size-4 text-muted" /> {r}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {popular.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted">Popular right now</p>
                  <div className="flex flex-wrap gap-2 px-1 pb-1">
                    {popular.map((p) => (
                      <button key={p} onClick={() => go(p)} className="chip">
                        <TrendingUp className="size-3.5 text-champagne-deep" /> {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              {(data?.categories.length || data?.brands.length) ? (
                <div className="flex flex-wrap gap-2 p-2">
                  {data?.categories.map((c) => (
                    <Link key={c.slug} href={`/c/${c.slug}`} onClick={() => setOpen(false)} className="chip">
                      in <b className="font-medium text-ink">{c.name}</b>
                    </Link>
                  ))}
                  {data?.brands.map((b) => (
                    <Link key={b.slug} href={`/search?q=${encodeURIComponent(b.name)}`} onClick={() => setOpen(false)} className="chip">
                      Brand: <b className="font-medium text-ink">{b.name}</b>
                    </Link>
                  ))}
                </div>
              ) : null}
              {productLinks.length > 0 ? (
                <ul>
                  {productLinks.map((p, i) => (
                    <li key={p.id}>
                      <Link href={`/p/${p.slug}`} onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-xl p-2 hover:bg-mist ${active === i ? "bg-mist" : ""}`}>
                        <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-mist">{p.image && <Image src={p.image} alt="" fill sizes="48px" className="object-cover" />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{p.name}</span>
                          <span className="block text-xs text-muted">
                            {p.category} · {p.sku}
                          </span>
                        </span>
                        <span className="text-sm font-medium">{formatINR(p.price)}</span>
                      </Link>
                    </li>
                  ))}
                  <li>
                    <button onClick={() => go(q)} className="mt-1 w-full rounded-xl px-2 py-2.5 text-left text-sm font-medium text-champagne-deep hover:bg-mist">
                      See all results for “{q.trim()}”
                    </button>
                  </li>
                </ul>
              ) : (
                !loading && (
                  <div className="p-3 text-sm text-ink-soft">
                    <p>No matches for “{q.trim()}”. Try a different word, or browse:</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {popular.slice(0, 5).map((p) => (
                        <button key={p} onClick={() => go(p)} className="chip">
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
              {loading && !data && <div className="space-y-2 p-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
