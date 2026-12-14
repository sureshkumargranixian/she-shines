"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { api, useStore } from "./StoreProvider";

export function LoginForm({ devMode }: { devMode: boolean }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
  const { refresh } = useStore();
  const [step, setStep] = useState<"phone" | "otp" | "name">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [codeLen, setCodeLen] = useState(6);
  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!cooldown) return;
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    const digits = phone.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(digits)) return setError("Enter a valid 10-digit mobile number");
    setBusy(true);
    try {
      const r = await api<{ length: number }>("/api/auth/otp/request", { method: "POST", json: { phone: digits } });
      setCodeLen(r.length);
      setStep("otp");
      setCooldown(30);
      setTimeout(() => otpRef.current?.focus(), 50);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function verify(e?: React.FormEvent, value = code) {
    e?.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const r = await api<{ needsName: boolean }>("/api/auth/otp/verify", { method: "POST", json: { phone: phone.replace(/\D/g, ""), code: value } });
      await refresh();
      // Checkout collects the name with the delivery address, so skip the extra screen there.
      if (r.needsName && !safeNext.startsWith("/checkout")) setStep("name");
      else {
        router.replace(safeNext);
        router.refresh();
      }
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (name.trim()) await api("/api/account/profile", { method: "PATCH", json: { name: name.trim() } });
      await refresh();
    } catch {}
    router.replace(safeNext);
    router.refresh();
  }

  return (
    <div>
      {step === "otp" && (
        <button onClick={() => setStep("phone")} className="-ml-2 mb-2 flex items-center gap-1 rounded-full px-2 py-1 text-sm text-ink-soft hover:bg-mist">
          <ArrowLeft className="size-4" /> Change number
        </button>
      )}
      <h1 className="font-display text-[2rem] leading-tight">{step === "phone" ? "Log in or sign up" : step === "otp" ? "Enter the code" : "What should we call you?"}</h1>
      <p className="mt-1.5 text-ink-soft">
        {step === "phone" && "We'll send a one-time code to your mobile."}
        {step === "otp" && `Sent to +91 ${phone.replace(/\D/g, "")}`}
        {step === "name" && "Add your name for orders and deliveries."}
      </p>

      {step === "phone" && (
        <form onSubmit={sendOtp} className="mt-7">
          <label htmlFor="phone" className="label">
            Mobile number
          </label>
          <div className="flex items-center gap-2">
            <span className="grid h-12 place-items-center rounded-[14px] border border-line bg-mist px-3.5 text-ink-soft">+91</span>
            <input id="phone" autoFocus inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} className="input text-lg tracking-wider" placeholder="98765 43210" />
          </div>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          <button className="btn-primary mt-5 w-full" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />} Send code
          </button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={verify} className="mt-7">
          <label htmlFor="otp" className="label">
            {codeLen}-digit code
          </label>
          <input ref={otpRef} id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={codeLen} value={code} onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, codeLen);
              setCode(v);
              if (v.length === codeLen) verify(undefined, v); // verify as soon as the last digit is in
            }} className="input text-center text-2xl tracking-[0.5em]" />
          {devMode && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Development mode: the code is the last 5 digits of your mobile number.</p>}
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          <button className="btn-primary mt-5 w-full" disabled={busy || code.length < codeLen}>
            {busy && <Loader2 className="size-4 animate-spin" />} Verify & continue
          </button>
          <button type="button" disabled={cooldown > 0 || busy} onClick={() => sendOtp()} className="mt-3 w-full text-sm text-ink-soft hover:text-ink disabled:text-muted">
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </form>
      )}

      {step === "name" && (
        <form onSubmit={saveName} className="mt-7">
          <label htmlFor="name" className="label">
            Full name
          </label>
          <input id="name" autoFocus autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="input" />
          <button className="btn-primary mt-5 w-full" disabled={busy}>
            Continue
          </button>
          <button type="button" onClick={() => router.replace(safeNext)} className="mt-3 w-full text-sm text-ink-soft hover:text-ink">
            Skip for now
          </button>
        </form>
      )}

      <p className="mt-7 flex items-center gap-2 text-xs text-muted">
        <ShieldCheck className="size-4 text-success" /> Your number is only used for orders and delivery updates.
      </p>
    </div>
  );
}
