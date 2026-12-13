"use client";
import { useState } from "react";
import { Loader2, Plus, Star, Trash2 } from "lucide-react";
import { api, useStore } from "./StoreProvider";

type Address = { id: string; label: string | null; fullName: string; phone: string; house: string; street: string; area: string; city: string; district: string; state: string; pincode: string; isDefault: boolean };
const FIELDS = [["fullName", "Full name"], ["phone", "Mobile"], ["pincode", "PIN code"], ["house", "House / door no."], ["street", "Street"], ["area", "Area"], ["city", "City"], ["district", "District"], ["state", "State"]] as const;

export function AddressBook({ initial }: { initial: Address[] }) {
  const { toast } = useStore();
  const [list, setList] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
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
        <form
          className="mt-5 grid gap-4 rounded-[22px] border border-line p-5 sm:grid-cols-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            setBusy(true);
            try {
              const r = await api<{ address: Address }>("/api/account/addresses", { method: "POST", json: data });
              setList([r.address, ...list.map((x) => (r.address.isDefault ? { ...x, isDefault: false } : x))]);
              setAdding(false);
              toast("Address saved");
            } catch (err) {
              toast((err as Error).message, "error");
            }
            setBusy(false);
          }}
        >
          {FIELDS.map(([k, l]) => (
            <div key={k}>
              <label className="label" htmlFor={`ab-${k}`}>{l}</label>
              <input id={`ab-${k}`} name={k} required defaultValue={k === "state" ? "Tamil Nadu" : ""} className="input" />
            </div>
          ))}
          <div className="flex gap-2 sm:col-span-3">
            <button className="btn-primary" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save address</button>
            <button type="button" className="btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button className="btn-outline mt-5" onClick={() => setAdding(true)}><Plus className="size-4" /> Add address</button>
      )}
    </div>
  );
}
