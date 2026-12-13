"use client";

import Image from "next/image";
import { useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { api } from "./StoreProvider";

export function BulkEnquiryForm({ categories, onDone }: { categories: string[]; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    try {
      await api("/api/enquiries", { method: "POST", json: data });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  if (done)
    return (
      <div className="py-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-success" strokeWidth={1.4} />
        <h3 className="mt-3 font-display text-2xl">Enquiry received</h3>
        <p className="mx-auto mt-2 max-w-sm text-ink-soft">Our team will call or WhatsApp you within one working day with pricing.</p>
        {onDone && (
          <button className="btn-outline mt-6" onClick={onDone}>
            Close
          </button>
        )}
      </div>
    );

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="be-name">Your name *</label>
        <input id="be-name" name="name" required maxLength={80} className="input" autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="be-mobile">Mobile number *</label>
        <input id="be-mobile" name="mobile" required inputMode="tel" maxLength={14} className="input" autoComplete="tel" />
      </div>
      <div>
        <label className="label" htmlFor="be-wa">WhatsApp number</label>
        <input id="be-wa" name="whatsapp" inputMode="tel" maxLength={14} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="be-biz">Business name</label>
        <input id="be-biz" name="businessName" maxLength={120} className="input" autoComplete="organization" />
      </div>
      <div>
        <label className="label" htmlFor="be-cat">Product category *</label>
        <select id="be-cat" name="category" required className="input" defaultValue="">
          <option value="" disabled>Choose a category</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
          <option>Mixed / multiple categories</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="be-qty">Quantity *</label>
        <input id="be-qty" name="quantity" required maxLength={60} placeholder="e.g. 150 pieces" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="be-req">Product requirements *</label>
        <textarea id="be-req" name="requirements" required rows={3} maxLength={2000} placeholder="Designs, colours, budget per piece, packaging…" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="be-loc">Location</label>
        <input id="be-loc" name="location" maxLength={120} placeholder="City / district" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="be-more">Additional information</label>
        <input id="be-more" name="additionalInfo" maxLength={500} placeholder="Delivery date, branding…" className="input" />
      </div>
      {error && <p className="text-sm text-danger sm:col-span-2">{error}</p>}
      <button className="btn-primary sm:col-span-2" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" />} Send enquiry
      </button>
    </form>
  );
}

export function BulkOrderBanner({ title, subtitle, buttonLabel, image, categories }: { title?: string; subtitle?: string; buttonLabel?: string; image?: string; categories: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="container-x py-8 sm:py-10">
      <div className="relative grid overflow-hidden rounded-[var(--radius-hero)] border border-champagne/40 md:grid-cols-[1.2fr_1fr]" style={{ background: "linear-gradient(120deg,#fbf6ee 0%,#f7e1e1 100%)" }}>
        <div className="relative z-10 p-7 sm:p-12">
          <h2 className="font-display text-[1.9rem] leading-tight sm:text-[2.6rem]">{title}</h2>
          {subtitle && <p className="mt-3 max-w-lg text-ink-soft">{subtitle}</p>}
          <button onClick={() => setOpen(true)} className="btn-primary mt-7 tracking-[0.12em]">
            {buttonLabel || "ENQUIRE NOW"}
          </button>
        </div>
        {image && (
          <div className="relative hidden min-h-[260px] md:block">
            <Image src={image} alt="" fill sizes="40vw" className="object-cover" />
            <span className="absolute inset-0 bg-gradient-to-r from-[#f9ebe6] to-transparent" />
          </div>
        )}
      </div>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="bulk-title">
          <div className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative max-h-[92vh] w-full max-w-2xl animate-sheet-up overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-lift sm:animate-shine-in sm:rounded-[28px] sm:p-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="bulk-title" className="font-display text-2xl sm:text-3xl">Bulk order enquiry</h2>
                <p className="mt-1 text-sm text-ink-soft">Tell us what you need — we'll share a quote within one working day.</p>
              </div>
              <button aria-label="Close" onClick={() => setOpen(false)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-mist">
                <X className="size-5" />
              </button>
            </div>
            <BulkEnquiryForm categories={categories} onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </section>
  );
}
