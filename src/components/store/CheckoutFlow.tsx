"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banknote, Building2, Check, CreditCard, Loader2, Lock, MapPin, Pencil, Plus, Smartphone, Truck, Zap } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { CouponBox, OrderSummary, type CartData } from "./CartView";
import { cn, formatINR } from "@/lib/utils";
import { track } from "@/lib/track";

type Address = { id: string; label: string | null; fullName: string; phone: string; house: string; street: string; area: string; city: string; district: string; state: string; pincode: string; landmark: string | null; isDefault: boolean };
type PayKey = "UPI" | "CARD" | "NETBANKING" | "COD";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: unknown) => void) => void };
  }
}

const STATES = ["Tamil Nadu", "Andhra Pradesh", "Karnataka", "Kerala", "Puducherry", "Telangana", "Maharashtra", "Delhi", "Gujarat", "West Bengal", "Uttar Pradesh", "Rajasthan", "Madhya Pradesh", "Odisha", "Bihar", "Punjab", "Haryana", "Assam", "Goa", "Jharkhand", "Chhattisgarh", "Uttarakhand", "Himachal Pradesh", "Jammu and Kashmir", "Tripura", "Meghalaya", "Manipur", "Nagaland", "Mizoram", "Arunachal Pradesh", "Sikkim", "Chandigarh", "Ladakh", "Lakshadweep", "Andaman and Nicobar Islands", "Dadra and Nagar Haveli and Daman and Diu"];

function loadRazorpay() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

function Step({ n, title, done, open, summary, onEdit, children }: { n: number; title: string; done: boolean; open: boolean; summary?: React.ReactNode; onEdit?: () => void; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-[22px] border p-5 transition sm:p-6", open ? "border-ink/20 shadow-soft" : "border-line")}>
      <div className="flex items-center gap-3">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium", done && !open ? "bg-success text-white" : open ? "bg-ink text-white" : "bg-mist text-muted")}>{done && !open ? <Check className="size-4" /> : n}</span>
        <h2 className={cn("flex-1 font-display text-xl sm:text-2xl", !open && !done && "text-muted")}>{title}</h2>
        {done && !open && onEdit && (
          <button onClick={onEdit} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-mist">
            <Pencil className="size-3.5" /> Change
          </button>
        )}
      </div>
      {done && !open && summary && <div className="mt-2 pl-11 text-sm text-ink-soft">{summary}</div>}
      {open && <div className="mt-5">{children}</div>}
    </section>
  );
}

const emptyAddress = (name: string, phone: string) => ({ label: "Home", fullName: name, phone, house: "", street: "", area: "", city: "", district: "", state: "Tamil Nadu", pincode: "", landmark: "" });

export function CheckoutFlow({
  customer,
  addresses: initialAddresses,
  payments,
  onlineConfigured,
  shipping,
}: {
  customer: { name: string; email: string; phone: string };
  addresses: Address[];
  payments: Record<PayKey, boolean>;
  onlineConfigured: boolean;
  shipping: { expressEnabled: boolean; expressFee: number; expressDaysSaved: number };
}) {
  const router = useRouter();
  const { setCartCount, toast } = useStore();
  const [step, setStep] = useState(customer.name ? (initialAddresses.length ? 3 : 2) : 1);
  const [name, setName] = useState(customer.name);
  const [email, setEmail] = useState(customer.email);
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState<string | null>(initialAddresses[0]?.id ?? null);
  const [adding, setAdding] = useState(initialAddresses.length === 0);
  const [form, setForm] = useState(emptyAddress(customer.name, customer.phone));
  const [formErr, setFormErr] = useState("");
  const [pinInfo, setPinInfo] = useState<{ serviceable: boolean; message: string; deliveryDays: number; codAvailable: boolean } | null>(null);
  const [method, setMethod] = useState<"standard" | "express">("standard");
  const [pay, setPay] = useState<PayKey | null>(null);
  const [cart, setCart] = useState<CartData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [pendingPayment, setPendingPayment] = useState<{ orderNumber: string; options: Record<string, unknown> } | null>(null);

  const selected = addresses.find((a) => a.id === addressId) || null;

  const loadCart = useCallback(async () => {
    const pm = pay === "COD" ? "COD" : pay ? "ONLINE" : "";
    const c = await api<CartData>(`/api/cart?method=${method}&payment=${pm}`);
    setCart(c);
    setCartCount(c.totals.itemCount);
    if (!c.active.length && !pendingPayment) router.replace("/cart");
  }, [method, pay, setCartCount, router, pendingPayment]);

  useEffect(() => {
    loadCart().catch(() => {});
  }, [loadCart]);

  useEffect(() => {
    track("begin_checkout", { currency: "INR" });
  }, []);

  const pin = selected?.pincode || (adding ? form.pincode : "");
  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(pin)) return setPinInfo(null);
    api<{ serviceable: boolean; message: string; deliveryDays: number; codAvailable: boolean; city?: string; district?: string; state?: string }>(`/api/location/pincode?pin=${pin}`)
      .then((r) => {
        setPinInfo(r);
        if (adding && !selected) setForm((f) => ({ ...f, city: f.city || r.city || "", district: f.district || r.district || "", state: r.state || f.state }));
      })
      .catch(() => setPinInfo(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  async function saveAddress(e: React.FormEvent) {
    e.preventDefault();
    setFormErr("");
    try {
      const r = await api<{ address: Address }>("/api/account/addresses", { method: "POST", json: form });
      setAddresses([r.address, ...addresses]);
      setAddressId(r.address.id);
      setAdding(false);
      setStep(3);
    } catch (err) {
      setFormErr((err as Error).message);
    }
  }

  const eta = (days: number) => new Date(Date.now() + Math.max(1, days) * 86400000).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const baseDays = pinInfo?.deliveryDays ?? 5;
  const codOk = payments.COD && (cart?.codAllowed ?? true) && (pinInfo?.codAvailable ?? true);

  function openRazorpay(orderNumber: string, options: Record<string, unknown>) {
    if (!window.Razorpay) return;
    const rz = new window.Razorpay({
      ...options,
      order_id: options.orderId,
      theme: { color: "#231C20" },
      modal: {
        ondismiss: () => {
          setBusy(false);
          setError("Payment was not completed. Your items are reserved for 30 minutes — you can try again.");
        },
      },
      handler: async (resp: Record<string, string>) => {
        try {
          await api("/api/payments/razorpay/verify", { method: "POST", json: resp });
          track("purchase", { transaction_id: orderNumber, currency: "INR", value: (options.amount as number) / 100 });
          router.replace(`/order/${orderNumber}?placed=1`);
        } catch (err) {
          setBusy(false);
          setError((err as Error).message);
        }
      },
    });
    rz.on("payment.failed", () => setError("The payment failed. Please try again or use another method."));
    rz.open();
  }

  async function placeOrder() {
    setError("");
    if (!name.trim()) return setStep(1);
    if (!selected) return setStep(2);
    if (!pay) return setError("Choose a payment method");
    setBusy(true);
    try {
      if (email !== customer.email || name !== customer.name) await api("/api/account/profile", { method: "PATCH", json: { name, email } }).catch(() => {});
      const r = await api<{ orderNumber: string; razorpay?: Record<string, unknown> }>("/api/checkout", {
        method: "POST",
        json: { addressId: selected.id, name, email, method, paymentMethod: pay, note: note || undefined },
      });
      if (!r.razorpay) {
        setCartCount(0);
        track("purchase", { transaction_id: r.orderNumber, currency: "INR", value: cart?.totals.total });
        router.replace(`/order/${r.orderNumber}?placed=1`);
        return;
      }
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("Couldn't load the payment window. Check your connection and try again.");
      setPendingPayment({ orderNumber: r.orderNumber, options: r.razorpay });
      openRazorpay(r.orderNumber, r.razorpay);
    } catch (err) {
      setBusy(false);
      const e = err as Error & { status?: number };
      setError(e.message);
      if (e.status === 409) loadCart();
    }
  }

  const PayOption = ({ k, icon: Icon, title, text }: { k: PayKey; icon: typeof Smartphone; title: string; text: string }) => {
    const enabled = k === "COD" ? codOk : payments[k];
    return (
      <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition", pay === k ? "border-ink bg-mist/60" : "border-line hover:border-ink/30", !enabled && "cursor-not-allowed opacity-50")}>
        <input type="radio" name="pay" className="size-4 accent-[#231c20]" disabled={!enabled} checked={pay === k} onChange={() => setPay(k)} />
        <Icon className="size-5 text-champagne-deep" strokeWidth={1.6} />
        <span className="flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-xs text-muted">{enabled ? text : k === "COD" ? "Not available for this order / PIN code" : "Coming soon"}</span>
        </span>
      </label>
    );
  };

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_400px] lg:gap-10">
      <div className="space-y-4">
        <Step n={1} title="Your details" done={!!name.trim()} open={step === 1} onEdit={() => setStep(1)} summary={<>{name} · +91 {customer.phone}{email && ` · ${email}`}</>}>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2) return;
              setStep(addresses.length && !adding ? 3 : 2);
            }}
          >
            <div>
              <label className="label" htmlFor="co-name">Full name</label>
              <input id="co-name" required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="co-email">Email (optional, for receipts)</label>
              <input id="co-email" type="email" autoComplete="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="co-phone">Mobile</label>
              <input id="co-phone" readOnly value={`+91 ${customer.phone}`} className="input bg-mist text-ink-soft" />
            </div>
            <div className="flex items-end">
              <button className="btn-primary w-full">Continue</button>
            </div>
          </form>
        </Step>

        <Step
          n={2}
          title="Delivery address"
          done={!!selected}
          open={step === 2}
          onEdit={() => setStep(2)}
          summary={selected && (
            <>
              {selected.fullName}, {selected.house}, {selected.street}, {selected.area}, {selected.city} – {selected.pincode}
              {pinInfo && <span className={pinInfo.serviceable ? "block text-success" : "block text-danger"}>{pinInfo.message}</span>}
            </>
          )}
        >
          {!adding && addresses.length > 0 && (
            <div className="space-y-3">
              {addresses.map((a) => (
                <label key={a.id} className={cn("flex cursor-pointer gap-3 rounded-2xl border p-4 transition", addressId === a.id ? "border-ink bg-mist/60" : "border-line hover:border-ink/30")}>
                  <input type="radio" name="addr" className="mt-1 size-4 accent-[#231c20]" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <span className="text-sm">
                    <span className="font-medium">{a.fullName}</span> {a.label && <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[11px] text-muted">{a.label}</span>}
                    <span className="mt-1 block text-ink-soft">
                      {a.house}, {a.street}, {a.area}, {a.city}, {a.district}, {a.state} – {a.pincode}
                    </span>
                    <span className="block text-ink-soft">+91 {a.phone}</span>
                  </span>
                </label>
              ))}
              {pinInfo && <p className={cn("flex items-center gap-2 text-sm", pinInfo.serviceable ? "text-success" : "text-danger")}><MapPin className="size-4" /> {pinInfo.message}</p>}
              <div className="flex flex-wrap gap-3 pt-1">
                <button className="btn-primary" disabled={!selected || pinInfo?.serviceable === false} onClick={() => setStep(3)}>
                  Deliver here
                </button>
                <button
                  className="btn-outline"
                  onClick={() => {
                    setAdding(true);
                    setAddressId(null);
                    setForm(emptyAddress(name, customer.phone));
                  }}
                >
                  <Plus className="size-4" /> Add new address
                </button>
              </div>
            </div>
          )}
          {adding && (
            <form onSubmit={saveAddress} className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ["fullName", "Full name", "name"],
                  ["phone", "Mobile number", "tel-national"],
                  ["pincode", "PIN code", "postal-code"],
                  ["house", "House / door no.", "address-line1"],
                  ["street", "Street", "address-line2"],
                  ["area", "Area / locality", "address-level3"],
                  ["city", "City", "address-level2"],
                  ["district", "District", ""],
                ] as const
              ).map(([k, label, ac]) => (
                <div key={k}>
                  <label className="label" htmlFor={`ad-${k}`}>{label}</label>
                  <input
                    id={`ad-${k}`}
                    required
                    autoComplete={ac || undefined}
                    inputMode={k === "phone" || k === "pincode" ? "numeric" : undefined}
                    maxLength={k === "phone" ? 10 : k === "pincode" ? 6 : 120}
                    value={form[k]}
                    onChange={(e) => setForm({ ...form, [k]: k === "phone" || k === "pincode" ? e.target.value.replace(/\D/g, "") : e.target.value })}
                    className="input"
                  />
                  {k === "pincode" && pinInfo && <p className={cn("mt-1 text-xs", pinInfo.serviceable ? "text-success" : "text-danger")}>{pinInfo.message}</p>}
                </div>
              ))}
              <div>
                <label className="label" htmlFor="ad-state">State</label>
                <select id="ad-state" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input" autoComplete="address-level1">
                  {STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="ad-landmark">Landmark (optional)</label>
                <input id="ad-landmark" maxLength={120} value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} className="input" />
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                {["Home", "Work", "Other"].map((l) => (
                  <button key={l} type="button" onClick={() => setForm({ ...form, label: l })} className={cn("chip", form.label === l && "chip-active")}>
                    {l}
                  </button>
                ))}
              </div>
              {formErr && <p className="text-sm text-danger sm:col-span-2">{formErr}</p>}
              <div className="flex gap-3 sm:col-span-2">
                <button className="btn-primary">Save & deliver here</button>
                {addresses.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setAdding(false);
                      setAddressId(addresses[0].id);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </Step>

        <Step n={3} title="Delivery speed" done={step > 3} open={step === 3} onEdit={() => setStep(3)} summary={method === "express" ? `Express — by ${eta(baseDays - shipping.expressDaysSaved)}` : `Standard — by ${eta(baseDays)}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={cn("flex cursor-pointer gap-3 rounded-2xl border p-4", method === "standard" ? "border-ink bg-mist/60" : "border-line")}>
              <input type="radio" name="ship" className="mt-1 size-4 accent-[#231c20]" checked={method === "standard"} onChange={() => setMethod("standard")} />
              <span>
                <span className="flex items-center gap-2 font-medium">
                  <Truck className="size-4 text-champagne-deep" /> Standard
                </span>
                <span className="block text-sm text-ink-soft">Arrives by {eta(baseDays)}</span>
              </span>
            </label>
            {shipping.expressEnabled && (
              <label className={cn("flex cursor-pointer gap-3 rounded-2xl border p-4", method === "express" ? "border-ink bg-mist/60" : "border-line")}>
                <input type="radio" name="ship" className="mt-1 size-4 accent-[#231c20]" checked={method === "express"} onChange={() => setMethod("express")} />
                <span>
                  <span className="flex items-center gap-2 font-medium">
                    <Zap className="size-4 text-champagne-deep" /> Express +{formatINR(shipping.expressFee)}
                  </span>
                  <span className="block text-sm text-ink-soft">Arrives by {eta(baseDays - shipping.expressDaysSaved)}</span>
                </span>
              </label>
            )}
          </div>
          <button className="btn-primary mt-4" onClick={() => setStep(4)}>
            Continue to payment
          </button>
        </Step>

        <Step n={4} title="Payment" done={!!pay && step > 4} open={step === 4} onEdit={() => setStep(4)}>
          {!onlineConfigured && (
            <p className="mb-3 rounded-xl bg-champagne-light/50 px-4 py-3 text-sm text-ink-soft">Online payments (UPI, cards, net banking) are being set up. Cash on Delivery is available now.</p>
          )}
          <div className="grid gap-3">
            <PayOption k="UPI" icon={Smartphone} title="UPI" text="Google Pay, PhonePe, Paytm & any UPI app" />
            <PayOption k="CARD" icon={CreditCard} title="Credit / debit card" text="Visa, Mastercard, RuPay" />
            <PayOption k="NETBANKING" icon={Building2} title="Net banking" text="All major Indian banks" />
            <PayOption k="COD" icon={Banknote} title="Cash on Delivery" text={cart?.totals.codFee || pay === "COD" ? "Small handling fee applies" : "Pay with cash or UPI at your door"} />
          </div>
          <div className="mt-4">
            <label className="label" htmlFor="co-note">Delivery instructions (optional)</label>
            <input id="co-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Call before delivery" className="input" />
          </div>
        </Step>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-32">
        <div className="rounded-[22px] border border-line p-5">
          <h2 className="mb-4 font-display text-2xl">Order summary</h2>
          {cart ? (
            <>
              <ul className="mb-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                {cart.active.map((l) => (
                  <li key={l.id} className="flex gap-3">
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-mist">
                      {l.image && <Image src={l.image} alt="" fill sizes="56px" className="object-cover" />}
                      <span className="absolute -right-0 -top-0 grid size-5 place-items-center rounded-bl-lg bg-ink text-[10px] text-white">{l.quantity}</span>
                    </span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="line-clamp-1">{l.name}</span>
                      {l.variantLabel && <span className="block text-xs text-muted">{l.variantLabel}</span>}
                      {l.issue && <span className="block text-xs text-danger">{l.issue}</span>}
                    </span>
                    <span className="text-sm font-medium">{formatINR(l.price * l.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="mb-4 border-t border-line pt-4">
                <CouponBox cart={cart} onChange={loadCart} />
              </div>
              <OrderSummary cart={cart} />
            </>
          ) : (
            <div className="skeleton h-60" />
          )}
          {error && <p className="mt-4 rounded-xl bg-danger/5 p-3 text-sm text-danger">{error}</p>}
          {pendingPayment && !busy ? (
            <button className="btn-gold mt-5 h-14 w-full" onClick={() => { setBusy(true); setError(""); openRazorpay(pendingPayment.orderNumber, pendingPayment.options); }}>
              Retry payment
            </button>
          ) : (
            <button className="btn-gold mt-5 h-14 w-full text-[15px]" disabled={busy || !cart || cart.hasIssues || !selected || !pay || step < 4} onClick={placeOrder} data-testid="place-order">
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
              {pay === "COD" ? `Place order · ${cart ? formatINR(cart.totals.total) : ""}` : `Pay ${cart ? formatINR(cart.totals.total) : ""}`}
            </button>
          )}
          <p className="mt-3 text-center text-xs text-muted">
            By placing your order you agree to our{" "}
            <Link href="/pages/terms-and-conditions" className="underline">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/pages/returns-and-refunds" className="underline">
              returns policy
            </Link>
            .
          </p>
        </div>
      </aside>
    </div>
  );
}
