"use client";
import { appFetch } from "@/lib/base-path";
import { useState } from "react";
import { Building2, Globe, Loader2, Mail, MapPin, Phone, Receipt } from "lucide-react";
import { Field, firstInvalid, focusField } from "@/components/form/Field";
import {
  STATE_NAMES, checkCompanyName, checkContactNumber, checkEmail, checkGstin, checkPincode, checkState, checkText, checkWebsite,
  cleanGstin, formatGstinHint, onlyDigits, stateFromCode,
} from "@/lib/india";
import { adminApi, toast } from "./client";

export type Company = {
  name: string; legalName: string; addressLine1: string; addressLine2: string; city: string; district: string;
  state: string; pincode: string; phone: string; email: string; gstin: string; website: string;
};

const rules: Record<keyof Company, (v: string, c: Company) => string> = {
  name: (v) => checkCompanyName(v),
  legalName: (v) => (v.trim() ? checkCompanyName(v).replace("company name", "legal name") : ""),
  addressLine1: (v) => checkText(v, "address line 1", 3, 120),
  addressLine2: (v) => (v.trim() ? checkText(v, "address line 2", 2, 120) : ""),
  city: (v) => checkText(v, "city", 2, 60),
  district: (v) => checkText(v, "district", 2, 60),
  state: (v) => checkState(v),
  pincode: (v) => checkPincode(v),
  phone: (v) => checkContactNumber(v),
  email: (v) => checkEmail(v),
  gstin: (v, c) => checkGstin(v, { state: c.state }),
  website: (v) => checkWebsite(v),
};

export function CompanyForm({ initial }: { initial: Company }) {
  const [c, setC] = useState<Company>(initial);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [server, setServer] = useState<Record<string, string>>({});

  const set = (k: keyof Company) => (v: string) => {
    setC((x) => ({ ...x, [k]: v }));
    setDirty(true);
    setServer((s) => ({ ...s, [k]: "" }));
  };
  const check = (k: keyof Company) => (v: string) => rules[k](v, c);
  const f = (k: keyof Company) => ({ id: `co-${k}`, value: c[k], onChange: set(k), check: check(k), showErrors: submitted, serverError: server[k] });

  async function lookupPin(pin: string) {
    if (pin.length !== 6 || checkPincode(pin)) return;
    try {
      const r = await appFetch(`/api/location/pincode?pin=${pin}`).then((x) => x.json());
      setC((x) => ({ ...x, city: x.city || r.city || "", district: x.district || r.district || "", state: r.state && STATE_NAMES.includes(r.state) ? r.state : x.state }));
    } catch {
      /* lookup is a convenience only */
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setError("");
    const bad = firstInvalid((Object.keys(rules) as (keyof Company)[]).map((k) => [`co-${k}`, rules[k](c[k], c)]));
    if (bad) {
      focusField(bad);
      setError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      const r = await adminApi<{ company: Company }>("/api/admin/company", { method: "PUT", body: c });
      setC(r.company);
      setDirty(false);
      setSubmitted(false);
      toast("Company details saved — new invoices use them now");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // GSTIN's first two digits say which state it is registered in; offer to match.
  const gstState = c.gstin.length >= 2 ? stateFromCode(c.gstin.slice(0, 2)) : "";

  return (
    <form onSubmit={save} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] [&>*]:min-w-0">
      <div className="space-y-6">
        <Section icon={Building2} title="Company" text="The name customers see on invoices.">
          <Field {...f("name")} label="Company name" required autoComplete="organization" maxLength={100} placeholder="SHE SHINES" className="sm:col-span-3" />
          <Field {...f("legalName")} label="Legal / registered name" optional maxLength={100} placeholder="As on your GST certificate" hint="Printed under the company name if it differs" className="sm:col-span-3" />
        </Section>

        <Section icon={MapPin} title="Full address" text="Typing the PIN code fills city, district and state where possible.">
          <Field {...f("addressLine1")} label="Address line 1" required autoComplete="address-line1" maxLength={120} placeholder="Door no., building, street" className="sm:col-span-6" />
          <Field {...f("addressLine2")} label="Address line 2" optional autoComplete="address-line2" maxLength={120} placeholder="Area / locality" className="sm:col-span-6" />
          <Field {...f("pincode")} label="PIN code" required inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="600040"
            clean={(v) => { const d = onlyDigits(v, 6); if (d.length === 6) lookupPin(d); return d; }} className="sm:col-span-2" />
          <Field {...f("city")} label="City" required autoComplete="address-level2" maxLength={60} className="sm:col-span-2" />
          <Field {...f("district")} label="District" required maxLength={60} className="sm:col-span-2" />
          <Field {...f("state")} as="select" options={STATE_NAMES} label="State" required placeholder="Choose state" hint="Same-state orders get CGST + SGST; other states get IGST" className="sm:col-span-6" />
        </Section>

        <Section icon={Phone} title="Contact" text="Shown on invoices so customers can reach you.">
          <Field {...f("phone")} label="Contact number" required type="tel" inputMode="tel" autoComplete="tel" maxLength={18} placeholder="+91 98765 43210" hint="Mobile, or landline with STD code" className="sm:col-span-3" />
          <Field {...f("email")} label="Email" required type="email" inputMode="email" autoComplete="email" maxLength={120} placeholder="billing@yourstore.in" className="sm:col-span-3" />
          <Field {...f("website")} label="Website" required inputMode="url" autoComplete="url" maxLength={120} placeholder="www.yourstore.in" hint="https:// is added for you" className="sm:col-span-6" />
        </Section>

        <Section icon={Receipt} title="GST registration" text="With a GSTIN, invoices print as Tax invoices. Leave it empty if you aren't registered yet.">
          <Field {...f("gstin")} label="GST number (GSTIN)" optional clean={cleanGstin} maxLength={15} autoComplete="off" placeholder="33ABCDE1234F1Z5"
            hint={formatGstinHint(c.gstin) || "15 characters; the first two digits are your state code"} className="sm:col-span-4" />
          {gstState && c.state && gstState !== c.state && (
            <div className="flex items-end sm:col-span-2">
              <button type="button" className="btn-outline h-12 w-full text-sm" onClick={() => set("state")(gstState)}>Use {gstState}</button>
            </div>
          )}
        </Section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
          <div className="bg-gradient-to-br from-champagne-light/70 via-white to-blush/60 px-5 py-4">
            <p className="text-xs font-medium text-champagne-deep">Invoice preview</p>
            <p className="mt-1 text-xs text-ink-soft">{c.gstin && !checkGstin(c.gstin, { state: c.state }) ? "Tax invoice" : "Invoice"}</p>
          </div>
          <div className="space-y-1 px-5 py-4 text-sm">
            <p className="font-display text-xl leading-tight">{c.name || "Company name"}</p>
            {c.legalName && <p className="text-ink-soft">{c.legalName}</p>}
            <p className="pt-1 text-ink-soft">{[c.addressLine1, c.addressLine2].filter(Boolean).join(", ") || "Address"}</p>
            <p className="text-ink-soft">{[c.city, c.district !== c.city ? c.district : ""].filter(Boolean).join(", ")}{c.city ? ", " : ""}{c.state} {c.pincode && `– ${c.pincode}`}</p>
            <div className="space-y-1 pt-2 text-xs text-ink-soft">
              {c.phone && <p className="flex items-center gap-1.5"><Phone className="size-3.5" /> {c.phone}</p>}
              {c.email && <p className="flex items-center gap-1.5 break-all"><Mail className="size-3.5" /> {c.email}</p>}
              {c.website && <p className="flex items-center gap-1.5 break-all"><Globe className="size-3.5" /> {c.website.replace(/^https?:\/\//, "")}</p>}
              {c.gstin && <p className="font-medium text-ink">GSTIN: {c.gstin}</p>}
            </div>
          </div>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-white/90 p-4 shadow-soft backdrop-blur">
          {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
          {dirty && !error && <p className="mb-3 text-sm text-muted">You have unsaved changes</p>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />} Save company details
          </button>
          <p className="mt-2 text-xs text-muted">Only new invoices change. Past orders keep their invoice as issued.</p>
        </div>
      </aside>
    </form>
  );
}

function Section({ icon: Icon, title, text, children }: { icon: React.ComponentType<{ className?: string }>; title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-champagne-light to-blush text-champagne-deep"><Icon className="size-[18px]" /></span>
        <div>
          <h2 className="font-display text-xl">{title}</h2>
          <p className="text-sm text-muted">{text}</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-6 [&>*]:min-w-0">{children}</div>
    </section>
  );
}
