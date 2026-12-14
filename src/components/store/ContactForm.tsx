"use client";
import { appFetch } from "@/lib/base-path";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Field, firstInvalid, focusField } from "@/components/form/Field";
import { checkEmail, checkMobile, checkName, checkText, cleanMobile } from "@/lib/india";

const checks = {
  name: (v: string) => checkName(v, "your name"),
  phone: checkMobile,
  email: (v: string) => checkEmail(v, false),
  message: (v: string) => checkText(v, "message", 10, 2000),
};

export function ContactForm() {
  const [f, setF] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const bad = firstInvalid((Object.keys(checks) as (keyof typeof checks)[]).map((k) => [`c-${k}`, checks[k](f[k])]));
    if (bad) return setShowErrors(true), focusField(bad);
    setState("busy");
    setError("");
    const res = await appFetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Couldn't send your message");
      setState("idle");
      return;
    }
    setState("done");
  }
  if (state === "done")
    return (
      <div className="flex items-start gap-3 rounded-[var(--radius-card)] bg-mist p-5">
        <CheckCircle2 className="mt-0.5 size-5 text-success" />
        <div><p className="font-medium">Message sent</p><p className="text-sm text-ink-soft">Thank you — our team will reply within one working day.</p></div>
      </div>
    );
  return (
    <form noValidate onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6 [&>*]:min-w-0">
      <h2 className="font-display text-2xl sm:col-span-2">Send us a message</h2>
      <Field id="c-name" label="Your name" required autoComplete="name" maxLength={80} value={f.name} onChange={set("name")} check={checks.name} showErrors={showErrors} className="sm:col-span-2" />
      <Field id="c-phone" label="Mobile number" required type="tel" inputMode="numeric" prefix="+91" autoComplete="tel-national" maxLength={14} value={f.phone} onChange={set("phone")} clean={cleanMobile} check={checks.phone} showErrors={showErrors} />
      <Field id="c-email" label="Email" optional type="email" inputMode="email" autoComplete="email" maxLength={120} value={f.email} onChange={(v) => set("email")(v.trim())} check={checks.email} showErrors={showErrors} />
      <Field id="c-message" as="textarea" rows={4} label="How can we help?" required maxLength={2000} value={f.message} onChange={set("message")} check={checks.message} showErrors={showErrors} className="sm:col-span-2" />
      <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.website} onChange={(e) => set("website")(e.target.value)} name="website" />
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
      <button className="btn-primary w-full sm:col-span-2 sm:w-fit" disabled={state === "busy"}>{state === "busy" && <Loader2 className="size-4 animate-spin" />} Send message</button>
    </form>
  );
}
