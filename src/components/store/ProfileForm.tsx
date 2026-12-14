"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { Field, firstInvalid, focusField } from "@/components/form/Field";
import { checkEmail, checkName } from "@/lib/india";

export function ProfileForm({ name: n0, email: e0, phone }: { name: string; email: string; phone: string }) {
  const { toast, refresh } = useStore();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(n0);
  const [email, setEmail] = useState(e0);
  const [showErrors, setShowErrors] = useState(false);
  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-3 [&>*]:min-w-0"
      onSubmit={async (e) => {
        e.preventDefault();
        const bad = firstInvalid([["pf-name", checkName(name)], ["pf-email", checkEmail(email, false)]]);
        if (bad) return setShowErrors(true), focusField(bad);
        setBusy(true);
        try {
          await api("/api/account/profile", { method: "PATCH", json: { name: name.trim(), email: email.trim() } });
          await refresh();
          toast("Profile saved");
        } catch (err) {
          toast((err as Error).message, "error");
        }
        setBusy(false);
      }}
    >
      <Field id="pf-name" label="Name" required autoComplete="name" maxLength={80} value={name} onChange={setName} check={(v) => checkName(v)} showErrors={showErrors} />
      <Field id="pf-email" label="Email" optional type="email" inputMode="email" autoComplete="email" maxLength={120} value={email} onChange={(v) => setEmail(v.trim())} check={(v) => checkEmail(v, false)} showErrors={showErrors} />
      <div>
        <label className="label" htmlFor="pf-phone">Mobile</label>
        <input id="pf-phone" readOnly value={`+91 ${phone}`} className="input bg-mist text-ink-soft" />
      </div>
      <button className="btn-primary w-fit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save changes</button>
    </form>
  );
}
