"use client";
import { useState } from "react";
import { Loader2, Plus, Star, Trash2 } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { Field, firstInvalid, focusField } from "@/components/form/Field";
import { ADDRESS_CHECKS, STATE_NAMES, cleanMobile, onlyDigits } from "@/lib/india";

type Address = { id: string; label: string | null; fullName: string; phone: string; house: string; street: string; area: string; city: string; district: string; state: string; pincode: string; isDefault: boolean };
type Key = "fullName" | "phone" | "pincode" | "house" | "street" | "area" | "city" | "district" | "state";
const FIELDS: [Key, string, string][] = [
  ["fullName", "Full name", "name"], ["phone", "Mobile", "tel-national"], ["pincode", "PIN code", "postal-code"],
  ["house", "House / door no.", "address-line1"], ["street", "Street", "address-line2"], ["area", "Area", "address-level3"],
  ["city", "City", "address-level2"], ["district", "District", ""],
];
const empty = (): Record<Key, string> => ({ fullName: "", phone: "", pincode: "", house: "", street: "", area: "", city: "", district: "", state: "Tamil Nadu" });

export function AddressBook({ initial }: { initial: Address[] }) {
  const { toast } = useStore();
  const [list, setList] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(empty);
  const [showErrors, setShowErrors] = useState(false);
  const set = (k: Key) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function lookupPin(pin: string) {
    try {
      const r = await api<{ city?: string; district?: string; state?: string }>(`/api/location/pincode?pin=${pin}`);
      setForm((f) => ({ ...f, city: f.city || r.city || "", district: f.district || r.district || "", state: r.state && STATE_NAMES.includes(r.state) ? r.state : f.state }));
    } catch {
      /* convenience only */
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = firstInvalid((Object.keys(form) as Key[]).map((k) => [`ab-${k}`, ADDRESS_CHECKS[k](form[k])]));
    if (bad) {
      setShowErrors(true);
      return focusField(bad);
    }
    setBusy(true);
    try {
      const r = await api<{ address: Address }>("/api/account/addresses", { method: "POST", json: form });
      setList([r.address, ...list.map((x) => (r.address.isDefault ? { ...x, isDefault: false } : x))]);
      setAdding(false);
      setForm(empty());
      setShowErrors(false);
      toast("Address saved");
    } catch (err) {
      toast((err as Error).message, "error");
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((a) => (
          <div key={a.id} className="rounded-[22px] border border-line p-4 text-sm">
            <p className="font-medium">{a.fullName} {a.isDefault && <span className="ml-1 rounded-full bg-champagne-light px-2 py-0.5 text-[11px] text-champagne-deep">Default</span>}</p>
            <p className="mt-1 text-ink-soft">{a.house}, {a.street}, {a.area}, {a.city}, {a.district}, {a.state} – {a.pincode}</p>
            <p className="text-ink-soft">+91 {a.phone}</p>
            <div className="mt-3 flex gap-2">
              {!a.isDefault && (
                <button className="btn-ghost btn-sm" onClick={async () => { await api(`/api/account/addresses/${a.id}`, { method: "PATCH", json: { isDefault: true } }); setList(list.map((x) => ({ ...x, isDefault: x.id === a.id }))); }}>
                  <Star className="size-4" /> Make default
                </button>
              )}
              <button className="btn-ghost btn-sm text-danger" onClick={async () => { await api(`/api/account/addresses/${a.id}`, { method: "DELETE" }); setList(list.filter((x) => x.id !== a.id)); }}>
                <Trash2 className="size-4" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
      {adding ? (
        <form noValidate className="mt-5 grid gap-4 rounded-[22px] border border-line p-5 sm:grid-cols-3 [&>*]:min-w-0" onSubmit={save}>
          {FIELDS.map(([k, l, ac]) => (
            <Field
              key={k}
              id={`ab-${k}`}
              label={l}
              required
              value={form[k]}
              onChange={set(k)}
              check={ADDRESS_CHECKS[k]}
              showErrors={showErrors}
              autoComplete={ac || undefined}
              type={k === "phone" ? "tel" : "text"}
              inputMode={k === "phone" || k === "pincode" ? "numeric" : undefined}
              prefix={k === "phone" ? "+91" : undefined}
              maxLength={k === "phone" ? 14 : k === "pincode" ? 6 : 120}
              clean={k === "phone" ? cleanMobile : k === "pincode" ? (v) => { const d = onlyDigits(v, 6); if (d.length === 6) lookupPin(d); return d; } : undefined}
            />
          ))}
          <Field id="ab-state" as="select" label="State" required options={STATE_NAMES} value={form.state} onChange={set("state")} check={ADDRESS_CHECKS.state} showErrors={showErrors} />
          <div className="flex gap-2 sm:col-span-3">
            <button className="btn-primary" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save address</button>
            <button type="button" className="btn-ghost" onClick={() => { setAdding(false); setShowErrors(false); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <button className="btn-outline mt-5" onClick={() => setAdding(true)}><Plus className="size-4" /> Add address</button>
      )}
    </div>
  );
}
