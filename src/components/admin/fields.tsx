"use client";
import { withBase } from "@/lib/base-path";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Field } from "@/lib/admin/resources";
import { adminApi, uploadImage, toast } from "./client";

type Opt = { value: string; label: string; meta?: string; image?: string };

const optionCache = new Map<string, Promise<Opt[]>>();
export function loadOptions(source: string) {
  if (!optionCache.has(source)) {
    optionCache.set(
      source,
      adminApi<{ options: Opt[] }>(`/api/admin/options?source=${source}`).then((r) => r.options).catch(() => {
        optionCache.delete(source);
        return [];
      }),
    );
  }
  return optionCache.get(source)!;
}
export function clearOptionCache() {
  optionCache.clear();
}

function useOptions(source?: string) {
  const [opts, setOpts] = useState<Opt[]>([]);
  useEffect(() => {
    if (source) loadOptions(source).then(setOpts);
  }, [source]);
  return opts;
}

export function toLocalInput(v: unknown) {
  if (!v) return "";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

const WIDTH: Record<string, string> = { full: "sm:col-span-6", half: "sm:col-span-3", third: "sm:col-span-2" };

export function FieldInput({ field, value, onChange, folder = "misc" }: { field: Field; value: unknown; onChange: (v: unknown) => void; folder?: string }) {
  const id = `f-${field.name}`;
  const wide = field.type === "boolean" ? field.width || "half" : field.width || "full";
  const label = (
    <label htmlFor={id} className="label">
      {field.label}
      {field.required && <span className="text-rose"> *</span>}
    </label>
  );
  const help = field.help ? <p className="mt-1 text-xs text-muted">{field.help}</p> : null;
  let control: React.ReactNode;

  switch (field.type) {
    case "readonly":
      control = (
        <div className="whitespace-pre-wrap rounded-2xl bg-mist px-4 py-2.5 text-sm text-ink-soft">
          {value === true ? "Yes" : value === false ? "No" : value === null || value === undefined || value === "" ? "—" : String(value)}
        </div>
      );
      break;
    case "textarea":
    case "richtext":
      control = <textarea id={id} rows={field.type === "richtext" ? 10 : 3} maxLength={field.max} className="input min-h-[5rem] py-2.5" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "percent":
      control = (
        <div className="relative">
          <input id={id} type="number" inputMode="decimal" min={0} max={field.max ?? 100} step={0.01} placeholder={field.help?.startsWith("Empty") ? "Default" : undefined} className="input pr-9" value={value === null || value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">%</span>
        </div>
      );
      break;
    case "number":
    case "money":
      control = (
        <div className="relative">
          {field.type === "money" && <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>}
          <input id={id} type="number" inputMode="numeric" min={field.min ?? 0} step={1} className={cn("input", field.type === "money" && "pl-8")} value={value === null || value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
        </div>
      );
      break;
    case "boolean":
      return (
        <div className={cn("col-span-6", WIDTH[wide])}>
          <Toggle id={id} checked={!!value} onChange={onChange} label={field.label} />
          {help}
        </div>
      );
    case "select":
      control = (
        <select id={id} className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
          {!field.required && <option value="">—</option>}
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );
      break;
    case "multiselect": {
      const arr = (value as string[]) || [];
      control = (
        <div className="flex flex-wrap gap-2">
          {field.options?.map((o) => {
            const on = arr.includes(o.value);
            return (
              <button type="button" key={o.value} onClick={() => onChange(on ? arr.filter((x) => x !== o.value) : [...arr, o.value])} className={on ? "chip chip-active" : "chip"} aria-pressed={on}>
                {o.label}
              </button>
            );
          })}
        </div>
      );
      break;
    }
    case "relation":
      control = <RelationSelect id={id} source={field.source!} value={(value as string) ?? ""} onChange={onChange} required={field.required} />;
      break;
    case "multirelation":
      control = field.source === "products" ? (
        <ProductPicker value={(value as string[]) || []} onChange={onChange} />
      ) : (
        <MultiCheck source={field.source!} value={(value as string[]) || []} onChange={onChange} />
      );
      break;
    case "image":
      control = <ImageField id={id} value={(value as string) || ""} onChange={onChange} folder={folder} />;
      break;
    case "datetime":
      control = <input id={id} type="datetime-local" className="input" value={toLocalInput(value)} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
      break;
    case "color":
      control = (
        <div className="flex items-center gap-2">
          <input type="color" aria-label={field.label} className="size-11 cursor-pointer rounded-full border border-line bg-white p-1" value={(value as string) || "#000000"} onChange={(e) => onChange(e.target.value)} />
          <input id={id} className="input" value={(value as string) || ""} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
      break;
    case "tags":
      control = <TagsInput id={id} value={(value as string[]) || []} onChange={onChange} />;
      break;
    case "password":
      control = <input id={id} type="password" autoComplete="new-password" className="input" value={(value as string) || ""} onChange={(e) => onChange(e.target.value)} />;
      break;
    default:
      control = <input id={id} className="input" maxLength={field.max} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
  return (
    <div className={cn("col-span-6", WIDTH[wide])}>
      {label}
      {control}
      {help}
    </div>
  );
}

export function Toggle({ id, checked, onChange, label }: { id?: string; checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm hover:border-champagne/60">
      <span className="relative inline-flex">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-champagne" />
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
      {label && <span>{label}</span>}
    </label>
  );
}

function RelationSelect({ id, source, value, onChange, required }: { id: string; source: string; value: string; onChange: (v: unknown) => void; required?: boolean }) {
  const opts = useOptions(source);
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled={required}>{required ? "Choose…" : "—"}</option>
      {opts.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

function MultiCheck({ source, value, onChange }: { source: string; value: string[]; onChange: (v: unknown) => void }) {
  const opts = useOptions(source);
  return (
    <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto rounded-2xl border border-line p-3">
      {opts.map((o) => {
        const on = value.includes(o.value);
        return (
          <button type="button" key={o.value} aria-pressed={on} className={on ? "chip chip-active" : "chip"} onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}>
            {o.label}
          </button>
        );
      })}
      {!opts.length && <span className="text-sm text-muted">Loading…</span>}
    </div>
  );
}

function TagsInput({ id, value, onChange }: { id: string; value: string[]; onChange: (v: unknown) => void }) {
  const [text, setText] = useState("");
  function add() {
    const t = text.trim().replace(/,$/, "");
    if (t && !value.includes(t)) onChange([...value, t]);
    setText("");
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-white px-2.5 py-2 focus-within:border-champagne">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-full bg-mist px-2.5 py-1 text-xs">
          {t}
          <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none"
        value={text}
        placeholder={value.length ? "" : "Type and press Enter"}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
      />
    </div>
  );
}

export function ImageField({ id, value, onChange, folder }: { id?: string; value: string; onChange: (v: string) => void; folder: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  async function handle(file?: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file, folder));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files?.[0]);
      }}
      className={cn("flex items-center gap-4 rounded-2xl border border-dashed p-3 transition-colors", drag ? "border-champagne bg-champagne-light/30" : "border-line bg-white")}
    >
      <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-mist">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={withBase(value)} alt="" className="size-full object-cover" />
        ) : (
          <ImagePlus className="size-6 text-muted" />
        )}
        {busy && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="size-5 animate-spin" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => ref.current?.click()} disabled={busy}>
            {value ? "Replace" : "Upload image"}
          </button>
          {value && (
            <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => onChange("")}>
              Remove
            </button>
          )}
        </div>
        <p className="truncate text-xs text-muted">{value || "JPG, PNG or WebP up to 8 MB — or drop a file here"}</p>
        <input id={id} ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" onChange={(e) => handle(e.target.files?.[0])} />
      </div>
    </div>
  );
}

/** Search-and-pick products, with ordering. */
export function ProductPicker({ value, onChange, max = 60 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Opt[]>([]);
  const [known, setKnown] = useState<Record<string, Opt>>({});
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const missing = value.filter((v) => !known[v]);
    if (!missing.length) return;
    adminApi<{ options: Opt[] }>(`/api/admin/options?source=products&ids=${missing.join(",")}`).then((r) =>
      setKnown((k) => ({ ...k, ...Object.fromEntries(r.options.map((o) => [o.value, o])) })),
    );
  }, [value, known]);

  useEffect(() => {
    const t = setTimeout(() => {
      adminApi<{ options: Opt[] }>(`/api/admin/options?source=products&q=${encodeURIComponent(q)}`).then((r) => {
        setResults(r.options);
        setKnown((k) => ({ ...k, ...Object.fromEntries(r.options.map((o) => [o.value, o])) }));
      });
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const selected = useMemo(() => value.map((v) => known[v] || { value: v, label: "Loading…" }), [value, known]);
  const move = (i: number, d: number) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="rounded-2xl border border-line bg-white">
      <div className="relative border-b border-line p-2">
        <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          className="w-full rounded-full bg-mist py-2 pl-9 pr-3 text-sm outline-none"
          placeholder="Search products by name or SKU to add"
          value={q}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => setQ(e.target.value)}
        />
        {open && (
          <ul className="absolute inset-x-2 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-line bg-white p-1 shadow-lift">
            {results.filter((r) => !value.includes(r.value)).map((r) => (
              <li key={r.value}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-mist"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => value.length < max && onChange([...value, r.value])}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.image ? <img src={withBase(r.image)} alt="" className="size-9 rounded-lg object-cover" /> : <span className="size-9 rounded-lg bg-mist" />}
                  <span className="min-w-0">
                    <span className="block truncate">{r.label}</span>
                    <span className="block text-xs text-muted">{r.meta}</span>
                  </span>
                </button>
              </li>
            ))}
            {!results.length && <li className="px-3 py-2 text-sm text-muted">No products found</li>}
          </ul>
        )}
      </div>
      <ol className="max-h-80 divide-y divide-line overflow-y-auto">
        {selected.map((s, i) => (
          <li key={s.value} className="flex items-center gap-3 px-3 py-2 text-sm">
            <span className="w-5 text-xs text-muted">{i + 1}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.image ? <img src={withBase(s.image)} alt="" className="size-9 rounded-lg object-cover" /> : <span className="size-9 rounded-lg bg-mist" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{s.label}</span>
              <span className="block text-xs text-muted">{s.meta}</span>
            </span>
            <button type="button" className="rounded-full p-1.5 hover:bg-mist" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="size-3.5" /></button>
            <button type="button" className="rounded-full p-1.5 hover:bg-mist" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="size-3.5" /></button>
            <button type="button" className="rounded-full p-1.5 text-danger hover:bg-blush" onClick={() => onChange(value.filter((v) => v !== s.value))} aria-label="Remove"><X className="size-3.5" /></button>
          </li>
        ))}
        {!selected.length && <li className="px-4 py-4 text-sm text-muted">No products picked yet.</li>}
      </ol>
    </div>
  );
}
