"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { api, useStore } from "./StoreProvider";

export function ProfileForm({ name, email, phone }: { name: string; email: string; phone: string }) {
  const { toast, refresh } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-4 sm:grid-cols-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setBusy(true);
        try {
          await api("/api/account/profile", { method: "PATCH", json: { name: String(fd.get("name") || ""), email: String(fd.get("email") || "") } });
          await refresh();
          toast("Profile saved");
        } catch (err) {
          toast((err as Error).message, "error");
        }
        setBusy(false);
      }}
    >
      <div>
        <label className="label" htmlFor="pf-name">Name</label>
        <input id="pf-name" name="name" defaultValue={name} minLength={2} maxLength={80} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="pf-email">Email (optional)</label>
        <input id="pf-email" name="email" type="email" defaultValue={email} maxLength={120} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="pf-phone">Mobile</label>
        <input id="pf-phone" readOnly value={`+91 ${phone}`} className="input bg-mist text-ink-soft" />
      </div>
      <button className="btn-primary w-fit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save changes</button>
    </form>
  );
}
