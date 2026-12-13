"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { getSettingsGroup } from "@/lib/admin/settings-schema";
import { adminApi, toast } from "./client";
import { FieldInput } from "./fields";

export function SettingsForm({ groupKey, initial }: { groupKey: string; initial: Record<string, unknown> }) {
  const group = getSettingsGroup(groupKey)!;
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi(`/api/admin/settings/${groupKey}`, { method: "PUT", body: values });
      toast("Settings saved — live on the website now");
      setDirty(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <div className="grid grid-cols-6 gap-4 p-5 sm:p-6">
        {group.fields.map((f) => (
          <FieldInput
            key={f.name}
            field={f}
            folder="settings"
            value={values[f.name]}
            onChange={(v) => {
              setValues((x) => ({ ...x, [f.name]: v }));
              setDirty(true);
            }}
          />
        ))}
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 rounded-b-[var(--radius-card)] border-t border-line bg-white/90 px-5 py-4 backdrop-blur">
        {error && <p role="alert" className="mr-auto text-sm text-danger">{error}</p>}
        {dirty && !error && <p className="mr-auto text-sm text-muted">You have unsaved changes</p>}
        <button className="btn-primary" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />} Save settings
        </button>
      </div>
    </form>
  );
}
