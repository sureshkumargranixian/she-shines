"use client";
import { withBase } from "@/lib/base-path";
import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Copy, ExternalLink, ImagePlus, Loader2, Plus, Receipt, Star, Timer, Trash2, X } from "lucide-react";
import { GST_RATES, baseFromInclusive, inclusiveFromBase, splitInclusive } from "@/lib/pricing";
import { cn, discountPercent, slugify } from "@/lib/utils";
import { adminApi, toast, uploadImage } from "./client";
import { ProductPicker, Toggle, toLocalInput } from "./fields";
import { RichText } from "./RichText";

import type { AttrDef, CatOpt, ProductValue, TaxDefaults } from "@/lib/admin/product-types";
type Img = ProductValue["images"][number];
type Variant = ProductValue["variants"][number];

function Section({ title, description, children, id }: { title: string; description?: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6">
      <h2 className="font-medium">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const num = (v: string) => (v === "" ? null : Number(v));
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function PricingEditor({ p, set, cat, tax, off }: { p: ProductValue; set: <K extends keyof ProductValue>(k: K, v: ProductValue[K]) => void; cat?: CatOpt; tax: TaxDefaults; off: number }) {
  const inheritedRate = cat?.gstRate ?? tax.defaultGstRate;
  const rate = p.gstRate ?? inheritedRate;
  const [baseText, setBaseText] = useState(() => (typeof p.price === "number" ? String(baseFromInclusive(p.price, rate)) : ""));
  const price = typeof p.price === "number" ? p.price : null;
  const split = price ? splitInclusive(price, rate) : null;
  const offerOn = !!p.saleEndsAt;

  function setRate(v: number | null) {
    set("gstRate", v);
    const r = v ?? inheritedRate;
    // Typing before GST keeps the base fixed and recalculates what the customer pays.
    if (!p.priceIncludesGst && baseText !== "") set("price", inclusiveFromBase(Number(baseText), r));
    else if (price) setBaseText(String(baseFromInclusive(price, r)));
  }
  function setMode(includes: boolean) {
    set("priceIncludesGst", includes);
    if (price) setBaseText(String(baseFromInclusive(price, rate)));
  }

  return (
    <div className="space-y-5">
      <div className="inline-grid grid-cols-2 gap-1 rounded-full bg-mist p-1 text-sm" role="radiogroup" aria-label="How you type prices">
        {[true, false].map((inc) => (
          <button key={String(inc)} type="button" role="radio" aria-checked={p.priceIncludesGst === inc} onClick={() => setMode(inc)} className={cn("rounded-full px-4 py-2 transition", p.priceIncludesGst === inc ? "bg-white font-medium shadow-soft" : "text-ink-soft hover:text-ink")}>
            {inc ? "Price includes GST" : "Price before GST"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="mrp">MRP (₹, incl. GST) <span className="text-rose">*</span></label>
          <input id="mrp" type="number" min={1} required className="input" value={p.mrp} onChange={(e) => set("mrp", e.target.value === "" ? "" : Number(e.target.value))} />
          <p className="mt-1 text-xs text-muted">As printed on the pack — MRP always includes tax</p>
        </div>
        <div>
          <label className="label" htmlFor="gstRate">GST rate</label>
          <select id="gstRate" className="input" value={p.gstRate === null ? "" : String(p.gstRate)} onChange={(e) => setRate(e.target.value === "" ? null : Number(e.target.value))}>
            <option value="">{cat ? `Category default (${inheritedRate}%)` : `Store default (${inheritedRate}%)`}</option>
            {GST_RATES.map((r) => (
              <option key={r} value={r}>{r}%</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="hsn">HSN code</label>
          <input id="hsn" inputMode="numeric" maxLength={8} className="input" placeholder={cat?.hsnCode ? `${cat.hsnCode} (category)` : "e.g. 7117"} value={p.hsnCode} onChange={(e) => set("hsnCode", e.target.value.replace(/\D/g, ""))} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {p.priceIncludesGst ? (
          <div>
            <label className="label" htmlFor="price">Selling price (₹, incl. GST) <span className="text-rose">*</span></label>
            <input id="price" type="number" min={1} required className="input" value={p.price} onChange={(e) => { const v = e.target.value === "" ? "" : Number(e.target.value); set("price", v); if (v !== "") setBaseText(String(baseFromInclusive(v, rate))); }} />
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="base">Price before GST (₹) <span className="text-rose">*</span></label>
            <input id="base" type="number" min={0.01} step={0.01} required className="input" value={baseText} onChange={(e) => { setBaseText(e.target.value); set("price", e.target.value === "" ? "" : inclusiveFromBase(Number(e.target.value), rate)); }} />
            <p className="mt-1 text-xs text-muted">Customer price is rounded to the nearest rupee</p>
          </div>
        )}
        <div className="sm:col-span-2">
          <div className="rounded-2xl bg-gradient-to-br from-champagne-light/60 to-blush/50 p-4" aria-live="polite">
            <p className="flex items-center gap-1.5 text-xs font-medium text-champagne-deep"><Receipt className="size-3.5" /> Price breakdown</p>
            {split ? (
              <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-xs text-ink-soft">Before GST</dt><dd className="font-semibold" data-testid="price-before-gst">{inr(split.taxable)}</dd></div>
                <div><dt className="text-xs text-ink-soft">GST {rate}%</dt><dd className="font-semibold" data-testid="gst-amount">{inr(split.gst)}</dd></div>
                <div><dt className="text-xs text-ink-soft">Customer pays</dt><dd className="font-semibold">{inr(price!)}</dd></div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-muted">Enter a price to see the GST split.</p>
            )}
            <p className="mt-2 text-xs text-ink-soft">
              {split && rate > 0 ? `In your state: CGST ${inr(Math.floor(split.gstPaise / 2) / 100)} + SGST ${inr((split.gstPaise - Math.floor(split.gstPaise / 2)) / 100)}. Other states: IGST ${inr(split.gst)}. ` : ""}
              {typeof p.price === "number" && typeof p.mrp === "number" && p.price > p.mrp ? <span className="text-danger">Price is above MRP.</span> : off > 0 ? `${off}% off MRP — calculated automatically.` : "No discount on MRP."}
            </p>
          </div>
        </div>
      </div>

      <div className={cn("rounded-2xl border p-4 transition", offerOn ? "border-rose/40 bg-blush/30" : "border-line")}>
        <Toggle
          checked={offerOn}
          onChange={(on) => {
            if (on) {
              const end = new Date(Date.now() + 3 * 86400000);
              end.setHours(23, 59, 0, 0);
              set("saleEndsAt", end.toISOString());
              if (p.priceAfterSale == null && typeof p.mrp === "number") set("priceAfterSale", p.mrp);
            } else {
              set("saleEndsAt", "");
              set("priceAfterSale", null);
            }
          }}
          label="Limited-time offer — show an ‘Offer ends in’ timer"
        />
        {offerOn && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="saleEnds"><Timer className="mr-1 inline size-3.5" />Offer ends at</label>
              <input id="saleEnds" type="datetime-local" suppressHydrationWarning className="input" value={toLocalInput(p.saleEndsAt)} onChange={(e) => set("saleEndsAt", e.target.value ? new Date(e.target.value).toISOString() : "")} />
            </div>
            <div>
              <label className="label" htmlFor="afterSale">Price after the offer ends (₹, incl. GST)</label>
              <input id="afterSale" type="number" min={1} className="input" value={p.priceAfterSale ?? ""} onChange={(e) => set("priceAfterSale", num(e.target.value))} />
              <p className="mt-1 text-xs text-muted">Must be higher than today&apos;s price. The selling price switches to this automatically when the timer ends — so the timer is always genuine.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProductForm({ initial, categories, brands, attrs, tax }: { initial: ProductValue; categories: CatOpt[]; brands: { id: string; name: string }[]; attrs: AttrDef[]; tax: TaxDefaults }) {
  const router = useRouter();
  const [p, setP] = useState<ProductValue>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const set = <K extends keyof ProductValue>(k: K, v: ProductValue[K]) => {
    setP((x) => ({ ...x, [k]: v }));
    setDirty(true);
  };

  const cat = categories.find((c) => c.id === p.categoryId);
  const group = cat?.group || "general";
  const groupAttrs = attrs.filter((a) => a.group === group);
  const off = typeof p.mrp === "number" && typeof p.price === "number" ? discountPercent(p.mrp, p.price) : 0;
  const isMakeup = group === "makeup";
  const variantStock = p.variants.filter((v) => v.active).reduce((s, v) => s + (Number(v.stock) || 0), 0);

  async function save(status?: ProductValue["status"]) {
    setBusy(true);
    setError("");
    const body = { ...p, status: status || p.status, slug: p.slug || undefined };
    try {
      const r = await adminApi<{ id: string }>(p.id ? `/api/admin/products/${p.id}` : "/api/admin/products", { method: p.id ? "PUT" : "POST", body });
      setDirty(false);
      if (status) setP((x) => ({ ...x, status }));
      toast(p.id ? "Product saved" : "Product created");
      if (!p.id) router.replace(`/admin/products/${r.id}`);
      else router.refresh();
    } catch (e) {
      setError((e as Error).message);
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    const r = await adminApi<{ id: string }>(`/api/admin/products/${p.id}/duplicate`, { body: {} }).catch((e) => toast(e.message, "error"));
    if (r) {
      toast("Copy created as a draft");
      router.push(`/admin/products/${r.id}`);
    }
  }
  async function remove() {
    if (!confirm(`Delete “${p.name}”? Products with orders are archived instead.`)) return;
    const r = await adminApi<{ message?: string }>(`/api/admin/products/${p.id}`, { method: "DELETE" }).catch((e) => toast(e.message, "error"));
    if (r) {
      toast(r.message || "Product deleted");
      router.push("/admin/products");
    }
  }

  const roots = categories.filter((c) => !c.parentId);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="pb-24"
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Section title="Basic information">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">Product name <span className="text-rose">*</span></label>
                <input id="name" className="input" required maxLength={160} value={p.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="sku">SKU / product code <span className="text-rose">*</span></label>
                <input id="sku" className="input uppercase" required maxLength={60} value={p.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} />
              </div>
              <div>
                <label className="label" htmlFor="slug">Web address</label>
                <div className="flex items-center rounded-full border border-line bg-white pl-4 text-sm focus-within:border-champagne">
                  <span className="text-muted">/p/</span>
                  <input id="slug" className="w-full bg-transparent py-2.5 pr-4 outline-none" placeholder={slugify(p.name) || "auto from name"} value={p.slug} onChange={(e) => set("slug", slugify(e.target.value))} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="cat">Category <span className="text-rose">*</span></label>
                <select id="cat" className="input" required value={p.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                  <option value="" disabled>Choose a category…</option>
                  {roots.map((r) => (
                    <optgroup key={r.id} label={r.name}>
                      <option value={r.id}>{r.name} (all)</option>
                      {categories.filter((c) => c.parentId === r.id).map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="brand">Brand</label>
                <select id="brand" className="input" value={p.brandId} onChange={(e) => set("brandId", e.target.value)}>
                  <option value="">No brand</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="short">Short description</label>
                <input id="short" className="input" maxLength={300} placeholder="One line shown under the product name" value={p.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <span className="label">Full description</span>
                <RichText label="Full description" value={p.description} onChange={(v) => set("description", v)} />
              </div>
            </div>
          </Section>

          <Section title="Photos" description="Up to 5 images. Drag to reorder — the first image is the main photo. Square or 4:5 portrait photos look best.">
            <ImagesEditor images={p.images} onChange={(v) => set("images", v)} productName={p.name} />
          </Section>

          <Section title="Price & GST" description="Customers always see the price including GST. Type it whichever way is easier — admin works out the rest.">
            <PricingEditor p={p} set={set} cat={cat} tax={tax} off={off} />
          </Section>

          <Section title="Stock & variants" description={`Add variants when the product comes in ${isMakeup ? "shades" : "sizes or colours"} with their own stock.`}>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="stock">Stock quantity</label>
                <input id="stock" type="number" min={0} className="input disabled:bg-mist disabled:text-muted" disabled={p.variants.length > 0} value={p.variants.length ? variantStock : p.stock} onChange={(e) => set("stock", Number(e.target.value) || 0)} />
                {p.variants.length > 0 && <p className="mt-1 text-xs text-muted">Total of active variants</p>}
              </div>
              <div>
                <label className="label" htmlFor="low">Low-stock alert at</label>
                <input id="low" type="number" min={0} className="input" value={p.lowStockAt} onChange={(e) => set("lowStockAt", Number(e.target.value) || 0)} />
              </div>
            </div>
            <VariantsEditor variants={p.variants} onChange={(v) => set("variants", v)} baseSku={p.sku} makeup={isMakeup} footwear={group === "footwear"} />
          </Section>

          {groupAttrs.length > 0 && (
            <Section title={`${cat?.parentName || cat?.name} details`} description="These fields depend on the category and appear in the product specifications.">
              <div className="grid gap-4 sm:grid-cols-2">
                {groupAttrs.map((a) => (
                  <AttrInput key={a.id} def={a} value={p.attributes[a.key]} onChange={(v) => set("attributes", { ...p.attributes, [a.key]: v })} />
                ))}
              </div>
            </Section>
          )}

          <Section title="More details">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="color">Colour</label>
                <input id="color" className="input" value={p.color} onChange={(e) => set("color", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="material">Material</label>
                <input id="material" className="input" value={p.material} onChange={(e) => set("material", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="occasion">Occasion</label>
                <input id="occasion" className="input" placeholder="e.g. Festive, Daily wear" value={p.occasion} onChange={(e) => set("occasion", e.target.value)} />
              </div>
              {([["weightGrams", "Weight (g)"], ["lengthCm", "Length (cm)"], ["widthCm", "Width (cm)"], ["heightCm", "Height (cm)"]] as const).map(([k, l]) => (
                <div key={k}>
                  <label className="label" htmlFor={k}>{l}</label>
                  <input id={k} type="number" min={0} step={k === "weightGrams" ? 1 : 0.1} className="input" value={p[k] ?? ""} onChange={(e) => set(k, num(e.target.value))} />
                </div>
              ))}
              <div className="sm:col-span-3">
                <label className="label" htmlFor="tags">Search keywords</label>
                <input id="tags" className="input" placeholder="Comma separated, e.g. temple, gold, wedding" value={p.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trim()).filter((t, i, a) => t || i === a.length - 1))} />
              </div>
            </div>
          </Section>

          <Section title="Frequently bought together" description="Up to 6 products suggested on this product's page.">
            <ProductPicker value={p.boughtTogether} max={6} onChange={(v) => set("boughtTogether", v.filter((x) => x !== p.id))} />
          </Section>

          <Section title="Search engine listing" description="Leave empty to use the product name and short description.">
            <div className="grid gap-4">
              <div>
                <label className="label" htmlFor="seoTitle">SEO title <span className="text-muted">({p.seoTitle.length}/70)</span></label>
                <input id="seoTitle" maxLength={70} className="input" value={p.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="seoDesc">SEO description <span className="text-muted">({p.seoDescription.length}/170)</span></label>
                <textarea id="seoDesc" maxLength={170} rows={2} className="input py-2.5" value={p.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} />
              </div>
              <div className="rounded-2xl bg-mist p-4 text-sm">
                <p className="truncate text-[#1a0dab]">{p.seoTitle || p.name || "Product name"} | SHE SHINES</p>
                <p className="text-xs text-emerald-800">sheshines.in/p/{p.slug || slugify(p.name) || "product"}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{p.seoDescription || p.shortDescription || "Short description appears here."}</p>
              </div>
            </div>
          </Section>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <Section title="Visibility">
            <div className="grid grid-cols-3 gap-1 rounded-full bg-mist p-1" role="radiogroup" aria-label="Status">
              {(["ACTIVE", "DRAFT", "ARCHIVED"] as const).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={p.status === s} onClick={() => set("status", s)} className={cn("rounded-full py-1.5 text-sm transition", p.status === s ? "bg-white font-medium shadow-soft" : "text-ink-soft")}>
                  {s === "ACTIVE" ? "Active" : s === "DRAFT" ? "Draft" : "Archived"}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{p.status === "ACTIVE" ? "Visible to shoppers." : p.status === "DRAFT" ? "Hidden until you publish." : "Hidden; kept for order history."}</p>
          </Section>
          <Section title="Badges & placement">
            <div className="space-y-2">
              <Toggle checked={p.isBestSeller} onChange={(v) => set("isBestSeller", v)} label="Best seller" />
              <Toggle checked={p.isNewArrival} onChange={(v) => set("isNewArrival", v)} label="New arrival" />
              <Toggle checked={p.isTrending} onChange={(v) => set("isTrending", v)} label="Trending" />
              <Toggle checked={p.isFeatured} onChange={(v) => set("isFeatured", v)} label="Featured" />
            </div>
          </Section>
          <Section title="Delivery & returns">
            <div className="space-y-2">
              <Toggle checked={p.codAvailable} onChange={(v) => set("codAvailable", v)} label="Cash on Delivery allowed" />
              <Toggle checked={p.returnable} onChange={(v) => set("returnable", v)} label="Returnable" />
            </div>
          </Section>
          {p.id && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-outline btn-sm" onClick={duplicate}><Copy className="size-4" /> Duplicate</button>
              <button type="button" className="btn-ghost btn-sm text-danger" onClick={remove}><Trash2 className="size-4" /> Delete</button>
            </div>
          )}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/90 backdrop-blur lg:left-72">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <p className={cn("mr-auto truncate text-sm", error ? "text-danger" : "text-muted")} role={error ? "alert" : undefined}>
            {error || (dirty ? "Unsaved changes" : p.id ? "All changes saved" : "New product")}
          </p>
          {p.id && p.status === "ACTIVE" && (
            <a href={withBase(`/p/${initial.slug}`)} target="_blank" rel="noopener" className="btn-ghost btn-sm"><ExternalLink className="size-4" /> View</a>
          )}
          {p.status !== "ACTIVE" && (
            <button type="button" className="btn-outline" disabled={busy} onClick={() => save("ACTIVE")}>Save & publish</button>
          )}
          <button className="btn-primary" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />} {p.id ? "Save" : "Create product"}
          </button>
        </div>
      </div>
    </form>
  );
}

function AttrInput({ def, value, onChange }: { def: AttrDef; value: unknown; onChange: (v: unknown) => void }) {
  const id = `attr-${def.key}`;
  const label = (
    <label className="label" htmlFor={id}>
      {def.label}
      {def.required && <span className="text-rose"> *</span>}
    </label>
  );
  switch (def.type) {
    case "select":
      return (
        <div>
          {label}
          <select id={id} className="input" value={(value as string) || ""} onChange={(e) => onChange(e.target.value)}>
            <option value="">—</option>
            {def.options.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
      );
    case "multiselect": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="sm:col-span-2">
          <span className="label">{def.label}</span>
          <div className="flex flex-wrap gap-2">
            {def.options.map((o) => {
              const on = arr.includes(o);
              return (
                <button type="button" key={o} aria-pressed={on} className={on ? "chip chip-active" : "chip"} onClick={() => onChange(on ? arr.filter((x) => x !== o) : [...arr, o])}>{o}</button>
              );
            })}
          </div>
        </div>
      );
    }
    case "boolean":
      return (
        <div className="self-end">
          <Toggle id={id} checked={value === true || value === "Yes"} onChange={(v) => onChange(v ? "Yes" : "No")} label={def.label} />
        </div>
      );
    case "textarea":
      return (
        <div className="sm:col-span-2">
          {label}
          <textarea id={id} rows={3} className="input py-2.5" value={(value as string) || ""} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case "date":
      return (
        <div>
          {label}
          <input id={id} type="date" className="input" value={(value as string) || ""} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    default:
      return (
        <div>
          {label}
          <input id={id} type={def.type === "number" ? "number" : "text"} className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
  }
}

function SortableImage({ img, index, onRemove, onPrimary, onAlt }: { img: Img; index: number; onRemove: () => void; onPrimary: () => void; onAlt: (v: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: img.url });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("w-36 shrink-0", isDragging && "z-10")}>
      <div className={cn("group relative aspect-[4/5] overflow-hidden rounded-2xl bg-mist ring-1 ring-line", index === 0 && "ring-2 ring-champagne", isDragging && "shadow-lift")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={withBase(img.url)} alt={img.alt || ""} className="size-full cursor-grab object-cover active:cursor-grabbing" {...attributes} {...listeners} />
        {index === 0 && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[0.7rem] font-medium shadow">Main photo</span>}
        <div className="absolute right-1.5 top-1.5 flex flex-col gap-1">
          <button type="button" onClick={onRemove} className="grid size-7 place-items-center rounded-full bg-white/90 text-danger shadow hover:bg-white" aria-label="Remove image"><X className="size-3.5" /></button>
          {index > 0 && (
            <button type="button" onClick={onPrimary} className="grid size-7 place-items-center rounded-full bg-white/90 shadow hover:bg-white" aria-label="Make main photo" title="Make main photo"><Star className="size-3.5" /></button>
          )}
        </div>
      </div>
      <input aria-label={`Image ${index + 1} description`} placeholder="Describe the photo" className="mt-1.5 w-full rounded-full border border-line px-3 py-1 text-xs outline-none focus:border-champagne" value={img.alt || ""} onChange={(e) => onAlt(e.target.value)} />
    </li>
  );
}

function ImagesEditor({ images, onChange, productName }: { images: Img[]; onChange: (v: Img[]) => void; productName: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const latest = useRef(images);
  latest.current = images;

  async function add(files: FileList | File[]) {
    const room = 5 - latest.current.length;
    const list = [...files].slice(0, room);
    if (!list.length) return toast("A product can have up to 5 images", "error");
    setBusy(list.length);
    for (const f of list) {
      try {
        const url = await uploadImage(f, "products");
        onChange([...latest.current, { url, alt: productName || null }]);
        latest.current = [...latest.current, { url, alt: productName || null }];
      } catch (e) {
        toast((e as Error).message, "error");
      }
      setBusy((b) => b - 1);
    }
  }
  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = images.findIndex((i) => i.url === e.active.id);
    const to = images.findIndex((i) => i.url === e.over!.id);
    onChange(arrayMove(images, from, to));
  }

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          add(e.dataTransfer.files);
        }
      }}
    >
      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={images.map((i) => i.url)} strategy={horizontalListSortingStrategy}>
          <ul className="relative flex gap-3 overflow-x-auto pb-2">
            {images.map((img, i) => (
              <SortableImage
                key={img.url}
                img={img}
                index={i}
                onRemove={() => onChange(images.filter((x) => x.url !== img.url))}
                onPrimary={() => onChange([img, ...images.filter((x) => x.url !== img.url)])}
                onAlt={(v) => onChange(images.map((x) => (x.url === img.url ? { ...x, alt: v } : x)))}
              />
            ))}
            {Array.from({ length: busy }).map((_, i) => (
              <li key={`b${i}`} className="grid aspect-[4/5] w-36 shrink-0 place-items-center rounded-2xl bg-mist"><Loader2 className="size-5 animate-spin text-muted" /></li>
            ))}
            {images.length + busy < 5 && (
              <li className="w-36 shrink-0">
                <button type="button" onClick={() => ref.current?.click()} className="grid aspect-[4/5] w-full place-items-center rounded-2xl border-2 border-dashed border-line text-sm text-muted transition hover:border-champagne hover:bg-champagne-light/20 hover:text-ink">
                  <span className="flex flex-col items-center gap-1.5"><ImagePlus className="size-6" /> Add photos<span className="text-xs">{5 - images.length} left</span></span>
                </button>
              </li>
            )}
          </ul>
        </SortableContext>
      </DndContext>
      <input ref={ref} type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => e.target.files && add(e.target.files).then(() => ref.current && (ref.current.value = ""))} />
    </div>
  );
}

function VariantsEditor({ variants, onChange, baseSku, makeup, footwear }: { variants: Variant[]; onChange: (v: Variant[]) => void; baseSku: string; makeup: boolean; footwear: boolean }) {
  const [quick, setQuick] = useState("");
  const upd = (i: number, patch: Partial<Variant>) => onChange(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const labelKey: "shade" | "size" = makeup ? "shade" : "size";
  const suggestion = useMemo(() => (footwear ? "36, 37, 38, 39, 40, 41" : makeup ? "Ruby Red, Nude Pink, Berry" : "S, M, L"), [footwear, makeup]);

  function generate() {
    const labels = quick.split(",").map((s) => s.trim()).filter(Boolean);
    const existing = new Set(variants.map((v) => (v[labelKey] || "").toLowerCase()));
    const add = labels
      .filter((l) => !existing.has(l.toLowerCase()))
      .map((l) => ({ sku: `${baseSku || "SKU"}-${slugify(l).toUpperCase().slice(0, 12)}`, size: makeup ? null : l, shade: makeup ? l : null, color: null, price: null, mrp: null, stock: 0, active: true }));
    onChange([...variants, ...add]);
    setQuick("");
  }

  return (
    <div className="mt-5">
      <div className="flex flex-col gap-2 rounded-2xl bg-mist p-3 sm:flex-row sm:items-center">
        <input className="input bg-white" aria-label={`Add ${makeup ? "shades" : "sizes"}`} placeholder={`Quick add ${makeup ? "shades" : "sizes"}: ${suggestion}`} value={quick} onChange={(e) => setQuick(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), generate())} />
        <button type="button" className="btn-outline btn-sm shrink-0" onClick={generate} disabled={!quick.trim()}><Plus className="size-4" /> Add variants</button>
      </div>
      {variants.length > 0 && (
        <div className="relative mt-3 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-mist/70 text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">{makeup ? "Shade" : "Size"}</th>
                <th className="px-3 py-2 font-medium">Colour</th>
                <th className="px-3 py-2 font-medium">SKU</th>
                <th className="px-3 py-2 font-medium">Price ₹</th>
                <th className="px-3 py-2 font-medium">MRP ₹</th>
                <th className="px-3 py-2 font-medium">Stock</th>
                <th className="px-3 py-2 font-medium">On</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={v.id || i} className="border-t border-line">
                  <td className="px-2 py-1.5"><input aria-label="Size or shade" className="w-full rounded-full border border-line px-3 py-1.5" value={v[labelKey] || ""} onChange={(e) => upd(i, { [labelKey]: e.target.value } as Partial<Variant>)} /></td>
                  <td className="px-2 py-1.5"><input aria-label="Colour" className="w-full rounded-full border border-line px-3 py-1.5" value={v.color || ""} onChange={(e) => upd(i, { color: e.target.value })} /></td>
                  <td className="px-2 py-1.5"><input aria-label="Variant SKU" className="w-full rounded-full border border-line px-3 py-1.5 uppercase" value={v.sku} onChange={(e) => upd(i, { sku: e.target.value.toUpperCase() })} /></td>
                  <td className="px-2 py-1.5"><input aria-label="Variant price" type="number" min={0} placeholder="Same" className="w-24 rounded-full border border-line px-3 py-1.5" value={v.price ?? ""} onChange={(e) => upd(i, { price: num(e.target.value) })} /></td>
                  <td className="px-2 py-1.5"><input aria-label="Variant MRP" type="number" min={0} placeholder="Same" className="w-24 rounded-full border border-line px-3 py-1.5" value={v.mrp ?? ""} onChange={(e) => upd(i, { mrp: num(e.target.value) })} /></td>
                  <td className="px-2 py-1.5"><input aria-label="Variant stock" type="number" min={0} className="w-20 rounded-full border border-line px-3 py-1.5" value={v.stock} onChange={(e) => upd(i, { stock: Number(e.target.value) || 0 })} /></td>
                  <td className="px-2 py-1.5"><input aria-label="Variant active" type="checkbox" className="size-4 accent-ink" checked={v.active} onChange={(e) => upd(i, { active: e.target.checked })} /></td>
                  <td className="px-2 py-1.5"><button type="button" aria-label="Remove variant" className="grid size-8 place-items-center rounded-full text-muted hover:bg-blush hover:text-danger" onClick={() => onChange(variants.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
