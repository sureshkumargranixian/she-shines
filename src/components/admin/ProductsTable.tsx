"use client";
import { appFetch, withBase } from "@/lib/base-path";
import { splitInclusive } from "@/lib/pricing";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Copy, Download, ExternalLink, Loader2, Pencil, Search, Trash2, Upload, X } from "lucide-react";
import { cn, formatINR, discountPercent } from "@/lib/utils";
import { adminApi, toast } from "./client";
import { Badge, Empty, StatusBadge } from "./ui";

type Row = {
  id: string; name: string; sku: string; slug: string; price: number; mrp: number; stock: number; status: string; soldCount: number;
  isFeatured: boolean; isBestSeller: boolean; isNewArrival: boolean; isTrending: boolean;
  category: { name: string; parent: { name: string } | null }; images: { url: string }[]; _count: { variants: number };
  gst: number; offer: boolean;
};

export function ProductFilters({ categories }: { categories: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v);
    else n.delete(k);
    n.delete("page");
    router.push(`${pathname}?${n}`);
  };
  const sel = (k: string, label: string, opts: [string, string][]) => (
    <select aria-label={label} className="input sm:w-auto" value={sp.get(k) || ""} onChange={(e) => set(k, e.target.value)}>
      <option value="">{label}</option>
      {opts.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
  return (
    <div className="mb-4 flex flex-col gap-2 lg:flex-row">
      <form
        className="relative flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          set("q", q.trim());
        }}
      >
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input className="input pl-10" placeholder="Search name, SKU or brand" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
      </form>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        {sel("category", "All categories", categories.map((c) => [c.value, c.label]))}
        {sel("status", "Any status", [["ACTIVE", "Active"], ["DRAFT", "Draft"], ["ARCHIVED", "Archived"]])}
        {sel("flag", "Any badge", [["bestseller", "Best sellers"], ["new", "New arrivals"], ["trending", "Trending"], ["featured", "Featured"]])}
        {sel("stock", "Any stock", [["low", "Low stock"], ["out", "Out of stock"]])}
        {sel("sort", "Newest first", [["name", "Name A–Z"], ["price", "Price low–high"], ["stock", "Stock low–high"], ["sold", "Best selling"]])}
      </div>
    </div>
  );
}

export function ProductsTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const all = rows.length > 0 && selected.length === rows.length;

  async function bulk(action: string) {
    if (!action) return;
    setBusy(true);
    try {
      const r = await adminApi<{ count: number; skipped: number }>("/api/admin/products/bulk", { body: { ids: selected, action } });
      toast(`Updated ${r.count} product${r.count === 1 ? "" : "s"}${r.skipped ? ` · ${r.skipped} skipped (no images)` : ""}`);
      setSelected([]);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function duplicate(id: string) {
    try {
      const r = await adminApi<{ id: string }>(`/api/admin/products/${id}/duplicate`, { body: {} });
      toast("Copy created as a draft");
      router.push(`/admin/products/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }
  async function remove(row: Row) {
    if (!confirm(`Delete “${row.name}”? Products with orders are archived instead.`)) return;
    try {
      const r = await adminApi<{ message?: string }>(`/api/admin/products/${row.id}`, { method: "DELETE" });
      toast(r.message || "Product deleted");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  if (!rows.length) return <Empty title="No products found" text="Try clearing filters, or add your first product." action={<NextLink className="btn-primary btn-sm" href="/admin/products/new">Add product</NextLink>} />;

  return (
    <>
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-champagne-light/40 px-4 py-2.5 text-sm">
          <span className="font-medium">{selected.length} selected</span>
          <select aria-label="Bulk action" className="rounded-full border border-line bg-white px-3 py-1.5" disabled={busy} value="" onChange={(e) => bulk(e.target.value)}>
            <option value="">Choose an action…</option>
            <option value="ACTIVE">Publish (Active)</option>
            <option value="DRAFT">Move to Draft</option>
            <option value="ARCHIVED">Archive</option>
            <option value="bestseller">Mark Best seller</option>
            <option value="unbestseller">Remove Best seller</option>
            <option value="new">Mark New arrival</option>
            <option value="unnew">Remove New arrival</option>
            <option value="trending">Mark Trending</option>
            <option value="untrending">Remove Trending</option>
            <option value="feature">Mark Featured</option>
            <option value="unfeature">Remove Featured</option>
          </select>
          {busy && <Loader2 className="size-4 animate-spin" />}
          <button className="ml-auto inline-flex items-center gap-1 text-ink-soft hover:text-ink" onClick={() => setSelected([])}>
            <X className="size-4" /> Clear
          </button>
        </div>
      )}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-mist/70 text-xs text-muted">
            <tr>
              <th className="w-10 px-4 py-2.5">
                <input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSelected(all ? [] : rows.map((r) => r.id))} className="size-4 accent-ink" />
              </th>
              <th className="px-2 py-2.5 font-medium">Product</th>
              <th className="px-4 py-2.5 font-medium">Category</th>
              <th className="px-4 py-2.5 text-right font-medium">Price</th>
              <th className="px-4 py-2.5 text-right font-medium">Stock</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const on = selected.includes(r.id);
              const off = discountPercent(r.mrp, r.price);
              return (
                <tr key={r.id} className={cn("border-t border-line hover:bg-mist/40", on && "bg-champagne-light/20")}>
                  <td className="px-4 py-3">
                    <input type="checkbox" aria-label={`Select ${r.name}`} checked={on} onChange={() => setSelected((s) => (on ? s.filter((x) => x !== r.id) : [...s, r.id]))} className="size-4 accent-ink" />
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {r.images[0] ? <img src={withBase(r.images[0].url)} alt="" className="size-12 rounded-xl object-cover ring-1 ring-line" /> : <span className="size-12 rounded-xl bg-mist" />}
                      <div className="min-w-0">
                        <NextLink href={`/admin/products/${r.id}`} className="block max-w-[20rem] truncate font-medium hover:text-champagne-deep">{r.name}</NextLink>
                        <p className="text-xs text-muted">
                          {r.sku}
                          {r._count.variants > 0 && ` · ${r._count.variants} variants`}
                          {r.soldCount > 0 && ` · ${r.soldCount} sold`}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.isBestSeller && <Badge tone="gold">Best seller</Badge>}
                          {r.isNewArrival && <Badge tone="blue">New</Badge>}
                          {r.isTrending && <Badge tone="violet">Trending</Badge>}
                          {r.isFeatured && <Badge tone="grey">Featured</Badge>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{r.category.parent ? `${r.category.parent.name} › ${r.category.name}` : r.category.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatINR(r.price)}
                    {off > 0 && <span className="block text-xs text-muted line-through">{formatINR(r.mrp)}</span>}
                    <span className="block text-[11px] text-muted" title={`Before GST ₹${splitInclusive(r.price, r.gst).taxable.toFixed(2)}`}>
                      {formatINR(Math.round(splitInclusive(r.price, r.gst).taxable))} + {r.gst}% GST
                    </span>
                    {r.offer && <span className="mt-0.5 inline-block rounded-full bg-blush px-1.5 text-[10px] text-rose">Timed offer</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className={cn(r.stock === 0 ? "text-danger" : r.stock <= 5 ? "text-amber-700" : "")}>{r.stock}</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    {r.status === "ACTIVE" && (
                      <a href={withBase(`/p/${r.slug}`)} target="_blank" rel="noopener" className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink" title="View on website" aria-label="View on website"><ExternalLink className="size-4" /></a>
                    )}
                    <NextLink href={`/admin/products/${r.id}`} className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink" title="Edit" aria-label="Edit"><Pencil className="size-4" /></NextLink>
                    <button onClick={() => duplicate(r.id)} className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink" title="Duplicate" aria-label="Duplicate"><Copy className="size-4" /></button>
                    <button onClick={() => remove(r)} className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-blush hover:text-danger" title="Delete" aria-label="Delete"><Trash2 className="size-4" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ImportExport() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; updated: number; errors: { row: number; sku: string; error: string }[] } | null>(null);

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await appFetch("/api/admin/products/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setResult(data);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <>
      <details className="relative">
        <summary className="btn-outline list-none [&::-webkit-details-marker]:hidden">
          <Download className="size-4" /> Import / export
        </summary>
        <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-line bg-white p-2 shadow-lift">
          <a className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-mist" href={withBase("/api/admin/products/export?format=xlsx")}><Download className="size-4" /> Export to Excel (.xlsx)</a>
          <a className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-mist" href={withBase("/api/admin/products/export?format=csv")}><Download className="size-4" /> Export to CSV</a>
          <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-mist" onClick={() => ref.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Import CSV or Excel
          </button>
          <p className="px-3 pb-2 pt-1 text-xs leading-relaxed text-muted">
            Tip: export first and use that file as your template. Rows are matched by SKU — existing products are updated, new SKUs are added as drafts unless status is ACTIVE.
          </p>
          <input ref={ref} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </div>
      </details>
      {result && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Import results">
          <button className="absolute inset-0 bg-ink/30 backdrop-blur-sm" aria-label="Close" onClick={() => setResult(null)} />
          <div className="relative w-full max-w-lg rounded-[var(--radius-hero)] bg-white p-6 shadow-lift animate-sheet-up">
            <h2 className="font-display text-xl">Import finished</h2>
            <p className="mt-2 text-sm text-ink-soft">{result.created} added · {result.updated} updated · {result.errors.length} with problems</p>
            {result.errors.length > 0 && (
              <ul className="mt-4 max-h-64 space-y-1.5 overflow-y-auto rounded-2xl bg-mist p-3 text-xs">
                {result.errors.map((e) => (
                  <li key={e.row}><b>Row {e.row}</b> {e.sku && `(${e.sku})`}: {e.error}</li>
                ))}
              </ul>
            )}
            <div className="mt-5 text-right"><button className="btn-primary" onClick={() => setResult(null)}>Done</button></div>
          </div>
        </div>
      )}
    </>
  );
}
