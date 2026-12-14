"use client";
import { useState } from "react";
import { Hash, Loader2 } from "lucide-react";
import { Field } from "@/components/form/Field";
import { checkInvoiceSeries, formatInvoiceNumber, fyLabel, INVOICE_MAX_LENGTH, type InvoiceSeriesSettings } from "@/lib/invoice-number";
import { adminApi, toast } from "./client";
import { cn } from "@/lib/utils";

type Status = { series: string; last: number; next: string; lastNumber: string | null };

export function InvoiceSeriesForm({ initial, status: s0 }: { initial: InvoiceSeriesSettings; status: Status }) {
  const [v, setV] = useState(initial);
  const [status, setStatus] = useState(s0);
  const [nextText, setNextText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const now = new Date();

  // A changed prefix or year format starts a new series at 1; otherwise numbering continues.
  const sameSeries = v.prefix === initial.prefix && v.fyFormat === initial.fyFormat;
  const last = sameSeries ? status.last : 0;
  const nextNum = nextText ? Number(nextText) : last + 1;
  const nextErr = nextText && (!Number.isInteger(nextNum) || nextNum <= last) ? `Must be ${last + 1} or more — numbers can't go backwards or repeat` : "";
  const formatErr = checkInvoiceSeries(v, nextNum || 1);
  const preview = formatInvoiceNumber(v, now, nextNum || 1);
  const set = <K extends keyof InvoiceSeriesSettings>(k: K, val: InvoiceSeriesSettings[K]) => setV((x) => ({ ...x, [k]: val }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (formatErr || nextErr) return setError(formatErr || nextErr);
    setBusy(true);
    setError("");
    try {
      const r = await adminApi<Status>("/api/admin/invoice-series", { method: "PUT", body: { ...v, ...(nextText ? { nextNumber: nextNum } : {}) } });
      setStatus(r);
      setNextText("");
      toast(`Saved — the next invoice will be ${r.next}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean) => cn("rounded-full px-4 py-2 text-sm transition", on ? "bg-white font-medium shadow-soft" : "text-ink-soft hover:text-ink");

  return (
    <form onSubmit={save} noValidate className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6" data-testid="invoice-series">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-champagne-light to-blush text-champagne-deep"><Hash className="size-[18px]" /></span>
        <div>
          <h2 className="font-display text-xl">Invoice numbering</h2>
          <p className="text-sm text-muted">Every confirmed order gets the next number in order, with no gaps or repeats. With a financial year in it, numbering restarts at 1 every 1 April.</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] [&>*]:min-w-0">
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <Field id="inv-prefix" label="Prefix" optional maxLength={6} value={v.prefix} placeholder="SS"
            clean={(x) => x.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)} onChange={(x) => set("prefix", x)}
            check={(x) => (/^[A-Z0-9]{0,6}$/.test(x) ? "" : "Up to 6 letters or digits")} hint="Letters or digits, e.g. your initials" />
          <Field id="inv-next" label="Next number" optional inputMode="numeric" maxLength={8} value={nextText} placeholder={String(last + 1)}
            clean={(x) => x.replace(/\D/g, "").slice(0, 8)} onChange={setNextText} check={() => nextErr}
            hint={sameSeries && status.lastNumber ? `Last issued: ${status.lastNumber}` : "Leave empty to start at 1, or continue from your old bills"} />
          <div className="sm:col-span-2">
            <p className="label">Financial year in the number</p>
            <div className="inline-flex flex-wrap gap-1 rounded-full bg-mist p-1" role="radiogroup" aria-label="Financial year format">
              {([["short", fyLabel(now, "short")], ["long", fyLabel(now, "long")], ["none", "Don't include"]] as const).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={v.fyFormat === k} className={chip(v.fyFormat === k)} onClick={() => set("fyFormat", k)}>{label}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Separator</p>
            <div className="inline-flex gap-1 rounded-full bg-mist p-1" role="radiogroup" aria-label="Separator">
              {(["/", "-"] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={v.separator === k} className={cn(chip(v.separator === k), "min-w-12 font-mono")} onClick={() => set("separator", k)}>{k}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="inv-padding">Digits</label>
            <select id="inv-padding" className="input" value={v.padding} onChange={(e) => set("padding", Number(e.target.value))}>
              {[3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} ({"0".repeat(n - 1)}1)</option>)}
            </select>
          </div>
        </div>

        <aside className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-br from-champagne-light/70 via-white to-blush/60 p-5">
          <div>
            <p className="text-xs font-medium text-champagne-deep">Next invoice</p>
            <p className="mt-1 break-all font-display text-[1.7rem] leading-tight" data-testid="invoice-next-preview">{preview}</p>
            <p className={cn("mt-1 text-xs", preview.length > INVOICE_MAX_LENGTH ? "text-danger" : "text-muted")}>{preview.length} of {INVOICE_MAX_LENGTH} characters allowed by GST</p>
            {!sameSeries && <p className="mt-2 text-xs text-ink-soft">This starts a new series. Numbers already issued stay as they are.</p>}
          </div>
          <div>
            {(error || formatErr) && <p role="alert" className="mb-2 text-sm text-danger">{error || formatErr}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save numbering</button>
          </div>
        </aside>
      </div>
    </form>
  );
}
