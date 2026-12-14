"use client";

import Image from "@/components/AppImage";
import { useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { api } from "./StoreProvider";
import { Field, firstInvalid, focusField } from "@/components/form/Field";
import { checkCompanyName, checkMobile, checkName, checkText, cleanMobile } from "@/lib/india";

type Enq = { name: string; mobile: string; whatsapp: string; businessName: string; category: string; quantity: string; requirements: string; location: string; additionalInfo: string };
const enquiryChecks: Partial<Record<keyof Enq, (v: string) => string>> = {
  name: (v) => checkName(v, "your name"),
  mobile: checkMobile,
  whatsapp: (v) => (v ? checkMobile(v).replace("mobile", "WhatsApp") : ""),
  businessName: (v) => (v.trim() ? checkCompanyName(v).replace("company", "business") : ""),
  category: (v) => (v ? "" : "Choose a category"),
  quantity: (v) => {
    const s = v.trim();
    if (!s) return "Enter the quantity";
    if (!/\d/.test(s)) return "Include a number, e.g. 150 pieces";
    return Number(s.match(/\d+/)![0]) < 1 ? "Quantity must be at least 1" : checkText(s, "quantity", 1, 60);
  },
  requirements: (v) => checkText(v, "requirements", 10, 2000),
  location: (v) => (v.trim() ? checkText(v, "location", 2, 120) : ""),
  additionalInfo: (v) => (v.trim() ? checkText(v, "additional information", 2, 500) : ""),
};

export function BulkEnquiryForm({ categories, onDone }: { categories: string[]; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [f, setF] = useState<Enq>({ name: "", mobile: "", whatsapp: "", businessName: "", category: "", quantity: "", requirements: "", location: "", additionalInfo: "" });
  const set = (k: keyof Enq) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const props = (k: keyof Enq) => ({ id: `be-${k}`, value: f[k], onChange: set(k), check: enquiryChecks[k], showErrors });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const bad = firstInvalid((Object.keys(enquiryChecks) as (keyof Enq)[]).map((k) => [`be-${k}`, enquiryChecks[k]!(f[k])]));
    if (bad) return setShowErrors(true), focusField(bad);
    setBusy(true);
    try {
      await api("/api/enquiries", { method: "POST", json: f });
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
    <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
      <Field {...props("name")} label="Your name" required maxLength={80} autoComplete="name" />
      <Field {...props("mobile")} label="Mobile number" required type="tel" inputMode="numeric" prefix="+91" maxLength={14} autoComplete="tel-national" clean={cleanMobile} />
      <Field {...props("whatsapp")} label="WhatsApp number" optional type="tel" inputMode="numeric" prefix="+91" maxLength={14} clean={cleanMobile} hint="Leave empty if it's the same as your mobile" />
      <Field {...props("businessName")} label="Business name" optional maxLength={100} autoComplete="organization" />
      <Field {...props("category")} as="select" options={[...categories, "Mixed / multiple categories"]} label="Product category" required placeholder="Choose a category" />
      <Field {...props("quantity")} label="Quantity" required maxLength={60} placeholder="e.g. 150 pieces" />
      <Field {...props("requirements")} as="textarea" rows={3} label="Product requirements" required maxLength={2000} placeholder="Designs, colours, budget per piece, packaging…" className="sm:col-span-2" />
      <Field {...props("location")} label="Location" optional maxLength={120} placeholder="City / district" />
      <Field {...props("additionalInfo")} label="Additional information" optional maxLength={500} placeholder="Delivery date, branding…" />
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
