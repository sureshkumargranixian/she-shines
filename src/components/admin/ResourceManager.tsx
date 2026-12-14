"use client";
import { withBase } from "@/lib/base-path";
import { useId, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ExternalLink, GripVertical, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { cn, formatDate, formatINR } from "@/lib/utils";
import { getResource, type Field, type Resource } from "@/lib/admin/resources";
import { adminApi, toast } from "./client";
import { FieldInput, clearOptionCache } from "./fields";
import { Badge, Empty, humanize } from "./ui";

type Row = Record<string, unknown> & { id: string };

function get(row: Row, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), row);
}

export function ResourceManager({ resourceKey, canEdit = true }: { resourceKey: string; canEdit?: boolean }) {
  const res = getResource(resourceKey)!;
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Row | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams({ page: String(page) });
    if (q) sp.set("q", q);
    for (const [k, v] of Object.entries(filters)) if (v) sp.set(k, v);
    try {
      const r = await adminApi<{ rows: Row[]; total: number; pageSize: number }>(`/api/admin/r/${res.key}?${sp}`);
      setRows(r.rows);
      setTotal(r.total);
      setPageSize(r.pageSize);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [res.key, page, q, filters]);

  // Deep link: /admin/r/<resource>?open=<id> opens that record (used by notifications).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("open");
    if (id) setEditing({ id } as Row);
  }, []);

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const dragEnabled = !!res.sortable && !q && !Object.values(filters).some(Boolean) && canEdit;
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  async function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = rows.findIndex((r) => r.id === e.active.id);
    const to = rows.findIndex((r) => r.id === e.over!.id);
    const next = arrayMove(rows, from, to);
    setRows(next);
    try {
      await adminApi(`/api/admin/r/${res.key}/reorder`, { body: { ids: next.map((r) => r.id) } });
      toast("Order saved");
    } catch (err) {
      toast((err as Error).message, "error");
      load();
    }
  }

  async function quickToggle(row: Row, name: string) {
    const v = !row[name];
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, [name]: v } : r)));
    try {
      await adminApi(`/api/admin/r/${res.key}/${row.id}`, { method: "PATCH", body: { [name]: v } });
      toast(v ? "Turned on" : "Turned off");
    } catch (e) {
      toast((e as Error).message, "error");
      load();
    }
  }

  async function remove(row: Row) {
    const name = String(row.name || row.title || row.label || row.code || row.term || row.question || res.singular.toLowerCase());
    if (!confirm(`Delete “${name}”? This can't be undone.`)) return;
    try {
      await adminApi(`/api/admin/r/${res.key}/${row.id}`, { method: "DELETE" });
      toast("Deleted");
      clearOptionCache();
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  const toggleable = new Set(res.fields.filter((f) => f.type === "boolean").map((f) => f.name));
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search {res.label}</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-10"
            placeholder={`Search ${res.label.toLowerCase()}`}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {res.filters?.map((f) => (
          <select
            key={f.name}
            aria-label={f.label}
            className="input sm:w-52"
            value={filters[f.name] || ""}
            onChange={(e) => {
              setFilters((x) => ({ ...x, [f.name]: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">All {f.label.toLowerCase()}</option>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        ))}
        {res.canCreate !== false && canEdit && (
          <button className="btn-primary shrink-0" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Add {res.singular.toLowerCase()}
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        {dragEnabled && rows.length > 1 && <p className="border-b border-line bg-mist/60 px-4 py-2 text-xs text-muted">Drag the handle to change the order on the website.</p>}
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-mist/70 text-xs text-muted">
              <tr>
                {dragEnabled && <th className="w-10" />}
                {res.columns.map((c) => (
                  <th key={c.name} className={cn("px-4 py-2.5 font-medium", c.type === "image" && "w-16")}>{c.label}</th>
                ))}
                <th className="w-28 px-4 py-2.5 text-right font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
              <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                <tbody>
                  {rows.map((row) => (
                    <SortableRow key={row.id} id={row.id} drag={dragEnabled}>
                      {res.columns.map((c) => (
                        <td key={c.name} className="px-4 py-3 align-middle">
                          <Cell res={res} row={row} col={c} onToggle={canEdit && toggleable.has(c.name) ? () => quickToggle(row, c.name) : undefined} onOpen={() => setEditing(row)} />
                        </td>
                      ))}
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {res.previewHref && typeof row.slug === "string" && (
                          <a href={withBase(res.previewHref.replace("{slug}", row.slug))} target="_blank" rel="noopener" className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink" aria-label="View on website" title="View on website">
                            <ExternalLink className="size-4" />
                          </a>
                        )}
                        <button className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink" onClick={() => setEditing(row)} aria-label="Edit" title={canEdit ? "Edit" : "View"}>
                          <Pencil className="size-4" />
                        </button>
                        {res.canDelete !== false && canEdit && (
                          <button className="inline-grid size-8 place-items-center rounded-full text-muted hover:bg-blush hover:text-danger" onClick={() => remove(row)} aria-label="Delete" title="Delete">
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </td>
                    </SortableRow>
                  ))}
                </tbody>
              </SortableContext>
          </table>
        </div>
        </DndContext>
        {loading && !rows.length && (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" /> Loading
          </div>
        )}
        {!loading && !rows.length && (
          <Empty
            title={q ? "Nothing matches your search" : `No ${res.label.toLowerCase()} yet`}
            text={q ? "Try a different word." : res.description}
            action={res.canCreate !== false && canEdit && !q ? <button className="btn-primary btn-sm" onClick={() => setEditing("new")}>Add {res.singular.toLowerCase()}</button> : undefined}
          />
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <span className="text-muted">Page {page} of {pages} · {total} total</span>
            <div className="flex gap-2">
              <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
              <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {editing && (
        <ResourceForm
          res={res}
          id={editing === "new" ? null : editing.id}
          canEdit={canEdit}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            clearOptionCache();
            load();
          }}
        />
      )}
    </>
  );
}

function SortableRow({ id, drag, children }: { id: string; drag: boolean; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !drag });
  return (
    <tr ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("border-t border-line bg-white hover:bg-mist/40", isDragging && "relative z-10 shadow-lift")}>
      {drag && (
        <td className="w-10 pl-3">
          <button {...attributes} {...listeners} className="grid size-8 cursor-grab place-items-center rounded-full text-muted hover:bg-mist active:cursor-grabbing" aria-label="Drag to reorder">
            <GripVertical className="size-4" />
          </button>
        </td>
      )}
      {children}
    </tr>
  );
}

function Cell({ row, col, onToggle, onOpen }: { res: Resource; row: Row; col: Resource["columns"][number]; onToggle?: () => void; onOpen: () => void }) {
  const v = get(row, col.name);
  switch (col.type) {
    case "image":
      return v ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={withBase(String(v))} alt="" className="size-11 rounded-xl object-cover ring-1 ring-line" />
      ) : (
        <span className="block size-11 rounded-xl bg-mist" />
      );
    case "boolean":
      return onToggle ? (
        <button onClick={onToggle} role="switch" aria-checked={!!v} aria-label={col.label} className={cn("relative h-6 w-11 rounded-full transition-colors", v ? "bg-ink" : "bg-line")}>
          <span className={cn("absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform", !!v && "translate-x-5")} />
        </button>
      ) : v ? (
        <Check className="size-4 text-success" aria-label="Yes" />
      ) : (
        <X className="size-4 text-muted" aria-label="No" />
      );
    case "date":
      return <span className="whitespace-nowrap text-ink-soft">{v ? formatDate(String(v)) : "—"}</span>;
    case "money":
      return <span>{v === null || v === undefined ? "—" : formatINR(Number(v))}</span>;
    case "badge":
      return v ? <Badge status={String(v)}>{humanize(String(v))}</Badge> : <span className="text-muted">—</span>;
    case "count":
      return <span className="tabular-nums">{v === null || v === undefined ? "—" : String(v)}</span>;
    case "relation":
      return <span className="text-ink-soft">{v ? String(v) : "—"}</span>;
    default: {
      const text = v === null || v === undefined || v === "" ? "—" : String(v);
      return (
        <button onClick={onOpen} className="max-w-[22rem] truncate text-left font-medium hover:text-champagne-deep" title={text}>
          {text}
        </button>
      );
    }
  }
}

export function ResourceForm({ res, id, onClose, onSaved, canEdit = true }: { res: Resource; id: string | null; onClose: () => void; onSaved: () => void; canEdit?: boolean }) {
  const [values, setValues] = useState<Record<string, unknown> | null>(id ? null : Object.fromEntries(res.fields.filter((f) => f.default !== undefined).map((f) => [f.name, f.default])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!id) return;
    adminApi<{ row: Record<string, unknown> }>(`/api/admin/r/${res.key}/${id}`)
      .then((r) => setValues(r.row))
      .catch((e) => {
        toast(e.message, "error");
        closeRef.current();
      });
  }, [id, res.key]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, []);

  const groups = useMemo(() => {
    const m = new Map<string, Field[]>();
    for (const f of res.fields) {
      const g = f.group || "Details";
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(f);
    }
    return [...m.entries()];
  }, [res.fields]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!values) return;
    setBusy(true);
    setError("");
    const body: Record<string, unknown> = {};
    for (const f of res.fields) if (f.type !== "readonly" && f.name in values) body[f.name] = values[f.name];
    try {
      await adminApi(id ? `/api/admin/r/${res.key}/${id}` : `/api/admin/r/${res.key}`, { method: id ? "PATCH" : "POST", body });
      toast(id ? "Changes saved" : `${res.singular} added`);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const folder = res.key.replace(/[^a-z]/g, "");
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={id ? `Edit ${res.singular}` : `Add ${res.singular}`}>
      <button className="absolute inset-0 bg-ink/30 backdrop-blur-sm animate-fade" aria-label="Close" onClick={onClose} />
      <form onSubmit={save} className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-white shadow-lift animate-shine-in sm:rounded-l-[var(--radius-hero)]">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-display text-xl">{id ? (canEdit ? `Edit ${res.singular.toLowerCase()}` : res.singular) : `Add ${res.singular.toLowerCase()}`}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-mist" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!values ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-12 rounded-2xl" />)}
            </div>
          ) : (
            <fieldset disabled={!canEdit} className="space-y-7">
              {groups.map(([g, fields]) => (
                <div key={g}>
                  {groups.length > 1 && <h3 className="mb-3 text-sm font-medium text-ink-soft">{g}</h3>}
                  <div className="grid grid-cols-6 gap-4">
                    {fields.map((f) => (
                      <FieldInput key={f.name} field={f} folder={folder} value={values[f.name]} onChange={(v) => setValues((x) => ({ ...x!, [f.name]: v }))} />
                    ))}
                  </div>
                </div>
              ))}
            </fieldset>
          )}
        </div>
        <div className="border-t border-line px-6 py-4">
          {error && <p role="alert" className="mb-3 rounded-xl bg-blush px-3 py-2 text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            {canEdit && (
              <button className="btn-primary" disabled={busy || !values}>
                {busy && <Loader2 className="size-4 animate-spin" />} {id ? "Save changes" : `Add ${res.singular.toLowerCase()}`}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
