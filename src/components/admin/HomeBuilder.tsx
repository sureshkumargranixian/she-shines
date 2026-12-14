"use client";
import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowUpRight, ChevronDown, Clock, Eye, EyeOff, GripVertical, Loader2, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SECTION_LIBRARY, type HomeSection, type SectionType } from "@/lib/home-sections";
import { adminApi, toast } from "./client";
import { ImageField, ProductPicker, loadOptions, toLocalInput } from "./fields";

const RAIL_SOURCES: [string, string][] = [
  ["bestseller", "Best sellers"],
  ["new", "New arrivals"],
  ["trending", "Trending now"],
  ["featured", "Featured products"],
  ["favourites", "Customer favourites (top rated)"],
  ["recommended", "Recommended (most viewed)"],
  ["category", "From a category"],
  ["manual", "Hand-picked products"],
];
const TRUST_ICONS = ["truck", "wallet", "rotate", "shield", "gift", "sparkles", "badge", "support"];
const MANAGED: Partial<Record<SectionType, [string, string]>> = {
  "promo-strip": ["/admin/r/promos", "Edit offer messages"],
  hero: ["/admin/r/banners", "Edit banners"],
  "category-circles": ["/admin/r/categories", "Edit categories"],
  collections: ["/admin/r/collections", "Edit collections"],
  budget: ["/admin/r/price-collections", "Edit price ranges"],
  social: ["/admin/settings/social", "Edit social links"],
  "bulk-order": ["/admin/r/enquiries", "View enquiries"],
};

const label = (t: SectionType) => SECTION_LIBRARY.find((s) => s.type === t)?.label || t;
const newId = () => Math.random().toString(36).slice(2, 10);

function MultiPick({ source, value, onChange, empty }: { source: string; value: string[]; onChange: (v: string[]) => void; empty: string }) {
  const [opts, setOpts] = useState<{ value: string; label: string }[]>([]);
  useEffect(() => {
    loadOptions(source).then(setOpts);
  }, [source]);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => {
          const on = value.includes(o.value);
          return (
            <button type="button" key={o.value} aria-pressed={on} className={on ? "chip chip-active" : "chip"} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}>
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted">{value.length ? `${value.length} selected` : empty}</p>
    </div>
  );
}

function CategorySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [opts, setOpts] = useState<{ value: string; label: string }[]>([]);
  useEffect(() => {
    loadOptions("categories").then(setOpts);
  }, []);
  return (
    <select className="input" aria-label="Category" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a category…</option>
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function SectionEditor({ s, onChange }: { s: HomeSection; onChange: (s: HomeSection) => void }) {
  const c = s.config as Record<string, unknown>;
  const setC = (k: string, v: unknown) => onChange({ ...s, config: { ...c, [k]: v } });
  const text = (k: "title" | "subtitle", l: string, ph?: string) => (
    <div>
      <label className="label">{l}</label>
      <input className="input" placeholder={ph} maxLength={k === "title" ? 120 : 300} value={s[k] || ""} onChange={(e) => onChange({ ...s, [k]: e.target.value })} />
    </div>
  );
  const cfg = (k: string, l: string, ph?: string, help?: string) => (
    <div>
      <label className="label">{l}</label>
      <input className="input" placeholder={ph} value={(c[k] as string) || ""} onChange={(e) => setC(k, e.target.value)} />
      {help && <p className="mt-1 text-xs text-muted">{help}</p>}
    </div>
  );
  const numCfg = (k: string, l: string, min = 1, max = 40) => (
    <div>
      <label className="label">{l}</label>
      <input type="number" className="input" min={min} max={max} value={Number(c[k]) || ""} onChange={(e) => setC(k, Math.max(min, Math.min(max, Number(e.target.value) || min)))} />
    </div>
  );
  const managed = MANAGED[s.type];

  return (
    <div className="space-y-4 border-t border-line bg-mist/40 p-4 sm:p-5">
      {managed && (
        <NextLink href={managed[0]} className="inline-flex items-center gap-1 text-sm text-champagne-deep hover:underline">
          {managed[1]} <ArrowUpRight className="size-3.5" />
        </NextLink>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {["featured-categories", "product-rail", "recently-viewed", "collections", "budget", "promo-banner", "bulk-order", "social"].includes(s.type) && text("title", "Heading")}
        {["featured-categories", "product-rail", "collections", "budget", "promo-banner", "bulk-order", "social"].includes(s.type) && text("subtitle", "Description (optional)")}
        {s.type === "hero" && numCfg("interval", "Seconds per slide", 3, 15)}
        {s.type === "featured-categories" && (
          <>
            {numCfg("limit", "How many cards", 2, 16)}
            {cfg("buttonLabel", "Button label", "Shop now")}
            <div className="sm:col-span-2">
              <span className="label">Categories to show</span>
              <MultiPick source="rootCategories" value={(c.categoryIds as string[]) || []} onChange={(v) => setC("categoryIds", v)} empty="None selected — categories marked Featured are shown." />
            </div>
          </>
        )}
        {s.type === "product-rail" && (
          <>
            <div>
              <label className="label">Which products</label>
              <select className="input" value={(c.source as string) || "bestseller"} onChange={(e) => setC("source", e.target.value)}>
                {RAIL_SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {numCfg("limit", "How many products", 2, 24)}
            {c.source === "category" && (
              <div className="sm:col-span-2">
                <span className="label">Category</span>
                <CategorySelect value={(c.categoryId as string) || ""} onChange={(v) => setC("categoryId", v)} />
              </div>
            )}
            {c.source === "manual" && (
              <div className="sm:col-span-2">
                <span className="label">Products (in this order)</span>
                <ProductPicker value={(c.productIds as string[]) || []} max={24} onChange={(v) => setC("productIds", v)} />
              </div>
            )}
            {cfg("viewAllLink", "“View all” link", "/products?sort=popular", "Leave empty to hide the link")}
          </>
        )}
        {s.type === "collections" && (
          <div className="sm:col-span-2">
            <span className="label">Collections to show</span>
            <MultiPick source="collections" value={(c.collectionIds as string[]) || []} onChange={(v) => setC("collectionIds", v)} empty="None selected — all visible collections are shown." />
          </div>
        )}
        {(s.type === "promo-banner" || s.type === "bulk-order") && (
          <>
            {cfg("buttonLabel", "Button label", s.type === "bulk-order" ? "ENQUIRE NOW" : "Shop now")}
            {s.type === "promo-banner" && cfg("link", "Button link", "/collections/perfect-gifts")}
            <div className="sm:col-span-2">
              <span className="label">{s.type === "promo-banner" ? "Desktop image (wide)" : "Image"}</span>
              <ImageField value={(c.image as string) || ""} onChange={(v) => setC("image", v)} folder="banners" />
            </div>
            {s.type === "promo-banner" && (
              <div className="sm:col-span-2">
                <span className="label">Mobile image (tall, optional)</span>
                <ImageField value={(c.mobileImage as string) || ""} onChange={(v) => setC("mobileImage", v)} folder="banners" />
              </div>
            )}
          </>
        )}
        {s.type === "trust" && (
          <div className="space-y-2 sm:col-span-2">
            <span className="label">Promises (2–4 work best)</span>
            {((c.items as { icon: string; title: string; text: string }[]) || []).map((it, i, arr) => (
              <div key={i} className="grid gap-2 rounded-2xl bg-white p-2 sm:grid-cols-[8rem_1fr_1fr_auto]">
                <select aria-label="Icon" className="input" value={it.icon} onChange={(e) => setC("items", arr.map((x, j) => (j === i ? { ...x, icon: e.target.value } : x)))}>
                  {TRUST_ICONS.map((ic) => <option key={ic}>{ic}</option>)}
                </select>
                <input aria-label="Title" className="input" value={it.title} onChange={(e) => setC("items", arr.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                <input aria-label="Text" className="input" value={it.text} onChange={(e) => setC("items", arr.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                <button type="button" aria-label="Remove" className="grid size-10 place-items-center rounded-full text-muted hover:bg-blush hover:text-danger" onClick={() => setC("items", arr.filter((_, j) => j !== i))}><X className="size-4" /></button>
              </div>
            ))}
            {((c.items as unknown[]) || []).length < 6 && (
              <button type="button" className="btn-outline btn-sm" onClick={() => setC("items", [...((c.items as unknown[]) || []), { icon: "sparkles", title: "", text: "" }])}><Plus className="size-4" /> Add promise</button>
            )}
          </div>
        )}
      </div>
      <details className="rounded-2xl bg-white p-3 text-sm" open={!!(c.startsAt || c.endsAt)}>
        <summary className="flex cursor-pointer items-center gap-1.5 text-ink-soft"><Clock className="size-4" /> Schedule (optional)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-muted">Show from
            <input type="datetime-local" className="input mt-1" value={toLocalInput(c.startsAt)} onChange={(e) => setC("startsAt", e.target.value ? new Date(e.target.value).toISOString() : "")} />
          </label>
          <label className="text-xs text-muted">Hide after
            <input type="datetime-local" className="input mt-1" value={toLocalInput(c.endsAt)} onChange={(e) => setC("endsAt", e.target.value ? new Date(e.target.value).toISOString() : "")} />
          </label>
        </div>
      </details>
    </div>
  );
}

function Row({ s, open, onToggleOpen, onChange, onRemove }: { s: HomeSection; open: boolean; onToggleOpen: () => void; onChange: (s: HomeSection) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id });
  const c = s.config as Record<string, string>;
  const scheduled = c.startsAt || c.endsAt;
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("overflow-hidden rounded-2xl border bg-white transition-shadow", isDragging ? "z-10 border-champagne shadow-lift" : "border-line shadow-soft", !s.enabled && "opacity-60")}>
      <div className="flex items-center gap-2 p-2 pr-3">
        <button {...attributes} {...listeners} className="grid size-10 shrink-0 cursor-grab place-items-center rounded-xl text-muted hover:bg-mist active:cursor-grabbing" aria-label={`Drag ${label(s.type)}`}>
          <GripVertical className="size-4" />
        </button>
        <button onClick={onToggleOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open}>
          <span className="min-w-0">
            <span className="block truncate font-medium">{s.title || label(s.type)}</span>
            <span className="block truncate text-xs text-muted">
              {s.title ? label(s.type) : SECTION_LIBRARY.find((l) => l.type === s.type)?.description}
              {s.type === "product-rail" && ` · ${RAIL_SOURCES.find(([v]) => v === c.source)?.[1] || ""}`}
              {scheduled && " · scheduled"}
            </span>
          </span>
          <ChevronDown className={cn("ml-auto size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
        </button>
        <button onClick={() => onChange({ ...s, enabled: !s.enabled })} className="grid size-9 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink" aria-label={s.enabled ? "Hide section" : "Show section"} title={s.enabled ? "Visible — click to hide" : "Hidden — click to show"}>
          {s.enabled ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
        </button>
        <button onClick={onRemove} className="grid size-9 place-items-center rounded-full text-muted hover:bg-blush hover:text-danger" aria-label="Remove section">
          <Trash2 className="size-4" />
        </button>
      </div>
      {open && <SectionEditor s={s} onChange={onChange} />}
    </li>
  );
}

export function HomeBuilder({ initial, hasChanges }: { initial: HomeSection[]; hasChanges: boolean }) {
  const router = useRouter();
  const [sections, setSections] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [adding, setAdding] = useState(false);
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const update = (next: HomeSection[]) => {
    setSections(next);
    setDirty(true);
  };

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    update(arrayMove(sections, sections.findIndex((s) => s.id === e.active.id), sections.findIndex((s) => s.id === e.over!.id)));
  }
  function add(type: SectionType) {
    const lib = SECTION_LIBRARY.find((s) => s.type === type)!;
    const s: HomeSection = { id: newId(), type, enabled: true, title: lib.defaults.title, subtitle: lib.defaults.subtitle, config: structuredClone(lib.defaults.config) };
    update([...sections, s]);
    setOpen(s.id);
    setAdding(false);
    setTimeout(() => document.getElementById("builder-end")?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
  }
  async function save(action: "draft" | "publish" | "discard", preview = false) {
    if (action === "discard" && !confirm("Throw away the draft and go back to the published homepage?")) return;
    setBusy(action + (preview ? "-p" : ""));
    const win = preview ? window.open("about:blank", "_blank") : null;
    try {
      await adminApi("/api/admin/home", { method: "PUT", body: { action, sections } });
      setDirty(false);
      if (win) win.location.href = withBase("/?preview=draft");
      toast(action === "publish" ? "Published — your homepage is live" : action === "discard" ? "Draft discarded" : "Draft saved");
      if (action === "discard") window.location.reload();
      else router.refresh();
    } catch (e) {
      win?.close();
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid gap-6 pb-24 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div>
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <ol className="space-y-2.5">
              {sections.map((s) => (
                <Row
                  key={s.id}
                  s={s}
                  open={open === s.id}
                  onToggleOpen={() => setOpen(open === s.id ? null : s.id)}
                  onChange={(n) => update(sections.map((x) => (x.id === s.id ? n : x)))}
                  onRemove={() => confirm(`Remove “${s.title || label(s.type)}” from the homepage?`) && update(sections.filter((x) => x.id !== s.id))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        <div id="builder-end" className="mt-3">
          {adding ? (
            <div className="rounded-2xl border border-dashed border-champagne bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-medium">Add a section</p>
                <button className="rounded-full p-1.5 hover:bg-mist" onClick={() => setAdding(false)} aria-label="Close"><X className="size-4" /></button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {SECTION_LIBRARY.map((l) => (
                  <button key={l.type} onClick={() => add(l.type)} className="rounded-xl border border-line p-3 text-left transition hover:border-champagne hover:bg-champagne-light/20">
                    <span className="block text-sm font-medium">{l.label}</span>
                    <span className="block text-xs text-muted">{l.description}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-4 text-sm text-ink-soft transition hover:border-champagne hover:text-ink">
              <Plus className="size-4" /> Add section
            </button>
          )}
        </div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <p className="font-medium">How it works</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-ink-soft">
            <li>Drag sections to reorder. Tap one to edit its heading, products, images or schedule.</li>
            <li>Use the eye to hide a section without deleting it.</li>
            <li><b>Preview</b> opens the draft in a new tab — only you can see it.</li>
            <li><b>Publish</b> makes it live for every shopper.</li>
          </ol>
        </div>
        {(hasChanges || dirty) && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {dirty ? "You have unsaved changes." : "The draft differs from the live homepage."}
            {!dirty && hasChanges && <button className="mt-2 block text-xs underline" onClick={() => save("discard")}>Discard draft</button>}
          </div>
        )}
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/90 backdrop-blur lg:left-72">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-end gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <span className="mr-auto text-sm text-muted">{sections.filter((s) => s.enabled).length} of {sections.length} sections visible</span>
          <button className="btn-ghost" disabled={!!busy} onClick={() => save("draft", true)}>{busy === "draft-p" ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />} Preview</button>
          <button className="btn-outline" disabled={!!busy} onClick={() => save("draft")}>{busy === "draft" && <Loader2 className="size-4 animate-spin" />} Save draft</button>
          <button className="btn-primary" disabled={!!busy} onClick={() => save("publish")}>{busy === "publish" && <Loader2 className="size-4 animate-spin" />} Publish</button>
        </div>
      </div>
    </div>
  );
}


