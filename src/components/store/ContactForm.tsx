"use client";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

export function ContactForm() {
  const [f, setF] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError("");
    const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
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
  const field = (k: "name" | "phone" | "email", label: string, type = "text", auto?: string) => (
    <div>
      <label className="label" htmlFor={`c-${k}`}>{label}</label>
      <input id={`c-${k}`} type={type} autoComplete={auto} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required={k === "name"} />
    </div>
  );
  return (
    <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
      <h2 className="font-display text-2xl sm:col-span-2">Send us a message</h2>
      <div className="sm:col-span-2">{field("name", "Your name", "text", "name")}</div>
      {field("phone", "Mobile number", "tel", "tel")}
      {field("email", "Email (optional)", "email", "email")}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="c-msg">How can we help?</label>
        <textarea id="c-msg" rows={4} required className="input py-3" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      </div>
      <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} name="website" />
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
      <button className="btn-primary w-full sm:col-span-2 sm:w-fit" disabled={state === "busy"}>{state === "busy" && <Loader2 className="size-4 animate-spin" />} Send message</button>
    </form>
  );
}
