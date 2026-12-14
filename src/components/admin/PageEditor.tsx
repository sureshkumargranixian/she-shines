"use client";
import { withBase } from "@/lib/base-path";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, Loader2, Plus, Trash2 } from "lucide-react";
import { slugify } from "@/lib/utils";
import { adminApi, toast } from "./client";
import { RichText } from "./RichText";
import { Toggle } from "./fields";
import { Badge } from "./ui";

type P = { id: string; title: string; slug: string; draftContent: string; seoTitle: string; seoDescription: string; showInFooter: boolean; published: boolean; hasChanges: boolean };

export function NewPageButton() {
  const router = useRouter();
  async function go() {
    const title = prompt("Page title (e.g. Size guide)");
    if (!title) return;
    try {
      const r = await adminApi<{ id: string }>("/api/admin/pages", { body: { title } });
      router.push(`/admin/pages/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }
  return <button className="btn-primary" onClick={go}><Plus className="size-4" /> New page</button>;
}

export function PageEditor({ page }: { page: P }) {
  const router = useRouter();
  const [p, setP] = useState(page);
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const set = <K extends keyof P>(k: K, v: P[K]) => (setP((x) => ({ ...x, [k]: v })), setDirty(true));

  async function save(action: "draft" | "publish" | "unpublish", thenPreview = false) {
    setBusy(action + thenPreview);
    const win = thenPreview ? window.open("about:blank", "_blank") : null;
    try {
      const r = await adminApi<{ slug: string }>(`/api/admin/pages/${p.id}`, { method: "PUT", body: { ...p, action } });
      setDirty(false);
      toast(action === "publish" ? "Published — live on the website" : action === "unpublish" ? "Page hidden from the website" : "Draft saved");
      if (win) win.location.href = withBase(`/pages/${r.slug}?preview=draft`);
      router.refresh();
    } catch (e) {
      win?.close();
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  }
  async function remove() {
    if (!confirm(`Delete the “${p.title}” page? Links to it will stop working.`)) return;
    await adminApi(`/api/admin/pages/${p.id}`, { method: "DELETE" });
    toast("Page deleted");
    router.push("/admin/pages");
  }

  return (
    <div className="grid gap-6 pb-24 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6">
        <div>
          <label className="label" htmlFor="title">Page title</label>
          <input id="title" className="input" value={p.title} onChange={(e) => set("title", e.target.value)} />
        </div>
        <div>
          <span className="label">Content</span>
          <RichText label="Page content" value={p.draftContent} onChange={(v) => set("draftContent", v)} minHeight={420} />
        </div>
      </div>
      <aside className="space-y-4">
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <p className="mb-3 flex flex-wrap gap-1.5">
            {p.published ? <Badge tone="green">Published</Badge> : <Badge>Hidden</Badge>}
            {(p.hasChanges || dirty) && <Badge tone="amber">Draft has changes</Badge>}
          </p>
          <label className="label" htmlFor="slug">Web address</label>
          <div className="flex items-center rounded-full border border-line pl-4 text-sm"><span className="text-muted">/pages/</span><input id="slug" className="w-full bg-transparent py-2.5 pr-4 outline-none" value={p.slug} onChange={(e) => set("slug", slugify(e.target.value))} /></div>
          <div className="mt-3"><Toggle checked={p.showInFooter} onChange={(v) => set("showInFooter", v)} label="Show in footer" /></div>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <p className="mb-3 font-medium">Search engine listing</p>
          <label className="label" htmlFor="st">SEO title</label>
          <input id="st" className="input" maxLength={70} value={p.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
          <label className="label mt-3" htmlFor="sd">SEO description</label>
          <textarea id="sd" className="input py-2.5" rows={3} maxLength={170} value={p.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {p.published && <button className="btn-ghost btn-sm" onClick={() => save("unpublish")}>Hide from website</button>}
          <button className="btn-ghost btn-sm text-danger" onClick={remove}><Trash2 className="size-4" /> Delete</button>
        </div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/90 backdrop-blur lg:left-72">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-end gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <span className="mr-auto text-sm text-muted">{dirty ? "Unsaved changes" : "Saved"}</span>
          <button className="btn-ghost" disabled={!!busy} onClick={() => save("draft", true)}><Eye className="size-4" /> Preview</button>
          <button className="btn-outline" disabled={!!busy} onClick={() => save("draft")}>{busy === "draftfalse" && <Loader2 className="size-4 animate-spin" />} Save draft</button>
          <button className="btn-primary" disabled={!!busy} onClick={() => save("publish")}>{busy === "publishfalse" && <Loader2 className="size-4 animate-spin" />} Publish</button>
        </div>
      </div>
    </div>
  );
}
