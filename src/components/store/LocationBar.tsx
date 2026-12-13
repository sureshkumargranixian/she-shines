"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Crosshair, Loader2, MapPin, X } from "lucide-react";
import { api, useStore } from "./StoreProvider";

export type SavedLocation = { label: string; pincode?: string; city?: string; message?: string; serviceable?: boolean; codAvailable?: boolean; deliveryDays?: number };
const KEY = "ss_location";

export function readLocation(): SavedLocation | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export function LocationBar({ prompt, geo, note }: { prompt: string; geo: boolean; note: string }) {
  const { customer } = useStore();
  const [loc, setLoc] = useState<SavedLocation | null>(null);
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState<"geo" | "pin" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoc(readLocation());
    const onChange = () => setLoc(readLocation());
    window.addEventListener("ss-location", onChange);
    return () => window.removeEventListener("ss-location", onChange);
  }, []);

  async function save(next: SavedLocation) {
    localStorage.setItem(KEY, JSON.stringify(next));
    setLoc(next);
    window.dispatchEvent(new Event("ss-location"));
    if (customer) await api("/api/account/location", { method: "POST", json: { pincode: next.pincode, city: next.city } }).catch(() => {});
  }

  async function checkPin(p: string, cityHint?: string) {
    const r = await api<{ serviceable: boolean; message: string; city?: string; deliveryDays: number; codAvailable: boolean }>(`/api/location/pincode?pin=${p}`);
    await save({ label: `${r.city || cityHint || "PIN"} ${p}`, pincode: p, city: r.city || cityHint, message: r.message, serviceable: r.serviceable, codAvailable: r.codAvailable, deliveryDays: r.deliveryDays });
    return r;
  }

  async function onPin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[1-9]\d{5}$/.test(pin)) return setError("Enter a valid 6-digit PIN code");
    setBusy("pin");
    try {
      const r = await checkPin(pin);
      if (!r.serviceable) setError(r.message);
      else setOpen(false);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(null);
  }

  function useMyLocation() {
    setError("");
    if (!("geolocation" in navigator)) return setError("Location isn't available on this device — enter your PIN code instead.");
    setBusy("geo");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&localityLanguage=en`);
          const g = (await res.json()) as { city?: string; locality?: string; postcode?: string };
          const city = g.city || g.locality;
          if (g.postcode && /^[1-9]\d{5}$/.test(g.postcode)) await checkPin(g.postcode, city);
          else await save({ label: city || "Current location", city });
          setOpen(false);
        } catch {
          setError("We found you, but couldn't read the address. Please enter your PIN code.");
        }
        setBusy(null);
      },
      () => {
        setBusy(null);
        setError("Location permission was denied. You can still enter your PIN code — shopping works either way.");
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  }

  return (
    <div className="border-b border-line/70 bg-mist/70">
      <div className="container-x">
        <button onClick={() => setOpen(true)} className="flex h-9 w-full items-center gap-2 text-left text-[13px] text-ink-soft md:w-auto" aria-haspopup="dialog">
          <MapPin className="size-4 shrink-0 text-champagne-deep" />
          <span className="truncate">
            Delivering to: <b className="font-medium text-ink">{loc?.label || prompt}</b>
            {loc?.message && <span className="hidden text-muted sm:inline"> · {loc.message}</span>}
          </span>
          <ChevronDown className="size-3.5 shrink-0" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="loc-title">
          <div className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md animate-sheet-up rounded-t-[28px] bg-white p-6 pb-8 shadow-lift sm:rounded-[28px] sm:animate-shine-in">
            <div className="mb-1 flex items-center justify-between">
              <h2 id="loc-title" className="font-display text-2xl">
                Where should we deliver?
              </h2>
              <button aria-label="Close" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full hover:bg-mist">
                <X className="size-5" />
              </button>
            </div>
            <p className="mb-5 text-sm text-ink-soft">{note}</p>
            {geo && (
              <button onClick={useMyLocation} disabled={busy !== null} className="btn-outline mb-4 w-full">
                {busy === "geo" ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />} Use my current location
              </button>
            )}
            <form onSubmit={onPin} className="flex gap-2">
              <label htmlFor="loc-pin" className="sr-only">
                PIN code
              </label>
              <input id="loc-pin" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="Enter 6-digit PIN code" className="input" />
              <button className="btn-primary shrink-0" disabled={busy !== null}>
                {busy === "pin" ? <Loader2 className="size-4 animate-spin" /> : "Check"}
              </button>
            </form>
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
            {loc?.message && !error && (
              <p className="mt-3 text-sm text-success">
                {loc.label}: {loc.message}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
