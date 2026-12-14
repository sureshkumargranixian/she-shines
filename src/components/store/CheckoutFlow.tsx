"use client";

import Image from "@/components/AppImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banknote, Building2, ChevronDown, CreditCard, Loader2, Lock, MapPin, Plus, Receipt, ShieldCheck, Smartphone, Truck, Wallet, Zap } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { CouponBox, OrderSummary, type CartData } from "./CartView";
import { cn, formatINR } from "@/lib/utils";
import { track } from "@/lib/track";
import { Field, firstInvalid, focusField } from "@/components/form/Field";
import { ADDRESS_CHECKS, STATE_NAMES, checkCompanyName, checkEmail, checkGstin, checkMobile, checkName, checkPincode, checkState, checkText, cleanGstin, cleanMobile, formatGstinHint, onlyDigits } from "@/lib/india";

type Address = { id: string; label: string | null; fullName: string; phone: string; house: string; street: string; area: string; city: string; district: string; state: string; pincode: string; landmark: string | null; isDefault: boolean };
type PayKey = "UPI" | "CARD" | "NETBANKING" | "COD";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: unknown) => void) => void };
  }
}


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

function Section({ icon: Icon, title, action, children }: { icon: typeof MapPin; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] border border-line bg-white p-4 shadow-soft sm:p-6">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-champagne-light/70 text-champagne-deep">
          <Icon className="size-4" strokeWidth={1.8} />
        </span>
        <h2 className="flex-1 font-display text-xl sm:text-2xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export type Billing = { name: string; phone: string; address: string; city: string; state: string; pincode: string; gstin: string; businessName: string };
export type LastBilling = (Billing & { sameAsDelivery: boolean }) | null;
type AddrForm = ReturnType<typeof emptyAddress>;

const addressRules = ADDRESS_CHECKS;
const billingRules: Record<Exclude<keyof Billing, "gstin" | "businessName">, (v: string) => string> = {
  name: (v) => checkName(v, "billing name"),
  phone: checkMobile,
  address: (v) => checkText(v, "billing address", 5, 250),
  city: (v) => checkText(v, "city", 2, 60),
  state: checkState,
  pincode: checkPincode,
};
const businessRule = (v: string) => (v.trim() ? checkCompanyName(v).replace("company", "business") : "");

const emptyAddress = (name: string, phone: string) => ({ label: "Home", fullName: name, phone, house: "", street: "", area: "", city: "", district: "", state: "Tamil Nadu", pincode: "", landmark: "" });

export function CheckoutFlow({
  customer,
  addresses: initialAddresses,
  payments,
  onlineConfigured,
  shipping,
  lastPayment,
  lastBilling,
}: {
  customer: { name: string; email: string; phone: string };
  addresses: Address[];
  payments: Record<PayKey, boolean>;
  onlineConfigured: boolean;
  shipping: { expressEnabled: boolean; expressFee: number; expressDaysSaved: number };
  lastPayment: PayKey | null;
  lastBilling: LastBilling;
}) {
  const router = useRouter();
  const { setCartCount } = useStore();
  const [email, setEmail] = useState(customer.email);
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState<string | null>(initialAddresses[0]?.id ?? null);
  const [adding, setAdding] = useState(initialAddresses.length === 0);
  const [choosing, setChoosing] = useState(false);
  const [form, setForm] = useState(emptyAddress(customer.name, customer.phone));
  const [pinInfo, setPinInfo] = useState<{ serviceable: boolean; message: string; deliveryDays: number; codAvailable: boolean } | null>(null);
  const [method, setMethod] = useState<"standard" | "express">("standard");
  const [pay, setPay] = useState<PayKey | null>(null);
  const [cart, setCart] = useState<CartData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  // Billing defaults to the delivery address, so most shoppers never touch it.
  const [sameBilling, setSameBilling] = useState(lastBilling?.sameAsDelivery ?? true);
  const [gstOpen, setGstOpen] = useState(!!lastBilling?.gstin);
  const [billing, setBilling] = useState<Billing>({
    name: lastBilling?.name || customer.name, phone: lastBilling?.phone || customer.phone, address: lastBilling?.address || "", city: lastBilling?.city || "",
    state: lastBilling?.state || "Tamil Nadu", pincode: lastBilling?.pincode || "", gstin: lastBilling?.gstin || "", businessName: lastBilling?.businessName || "",
  });
  const setB = (k: keyof Billing) => (v: string) => setBilling((b) => ({ ...b, [k]: v }));
  const [pendingPayment, setPendingPayment] = useState<{ orderNumber: string; options: Record<string, unknown> } | null>(null);

  const selected = adding ? null : addresses.find((a) => a.id === addressId) || null;
  const codOk = payments.COD && (cart?.codAllowed ?? true) && (pinInfo?.codAvailable ?? true);
  const isEnabled = (k: PayKey) => (k === "COD" ? codOk : payments[k]);
  // Pre-select the customer's last method, then UPI, then COD — so a returning buyer pays in one tap.
  const effectivePay: PayKey | null = pay && isEnabled(pay) ? pay : ([lastPayment, "UPI", "COD", "CARD", "NETBANKING"] as (PayKey | null)[]).find((k): k is PayKey => !!k && isEnabled(k)) ?? null;

  const loadCart = useCallback(async () => {
    const pm = effectivePay === "COD" ? "COD" : effectivePay ? "ONLINE" : "";
    const c = await api<CartData>(`/api/cart?method=${method}&payment=${pm}`);
    setCart(c);
    setCartCount(c.totals.itemCount);
    if (!c.active.length && !pendingPayment) router.replace("/cart");
  }, [method, effectivePay, setCartCount, router, pendingPayment]);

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
        if (adding) setForm((f) => ({ ...f, city: f.city || r.city || "", district: f.district || r.district || "", state: r.state || f.state }));
      })
      .catch(() => setPinInfo(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  const eta = (days: number) => new Date(Date.now() + Math.max(1, days) * 86400000).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const baseDays = pinInfo?.deliveryDays ?? 5;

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
    if (!effectivePay) return setError("Choose a payment method");
    if (pinInfo?.serviceable === false) return setError(pinInfo.message);
    // Check every field first and jump to the first one that needs fixing.
    const billState = sameBilling ? (selected?.state ?? form.state) : billing.state;
    const bad = firstInvalid([
      ...(selected ? [] : (Object.keys(addressRules) as (keyof AddrForm)[]).map((k) => [`ad-${k}`, addressRules[k](String(form[k] ?? ""))] as [string, string])),
      ...(sameBilling ? [] : (Object.keys(billingRules) as (keyof typeof billingRules)[]).map((k) => [`bl-${k}`, billingRules[k](billing[k])] as [string, string])),
      ...(gstOpen ? ([["bl-gstin", checkGstin(billing.gstin, { state: billState })], ["bl-business", businessRule(billing.businessName)]] as [string, string][]) : []),
      ["co-email", checkEmail(email, false)],
    ]);
    if (bad) {
      setShowErrors(true);
      if (bad === "co-email") (document.getElementById("co-more") as HTMLDetailsElement | null)?.setAttribute("open", "");
      setTimeout(() => focusField(bad), 0);
      return setError("Please check the highlighted details.");
    }
    setBusy(true);
    try {
      // New address is saved as part of placing the order — no separate "save" click.
      let addr = selected;
      if (!addr) {
        const r = await api<{ address: Address }>("/api/account/addresses", { method: "POST", json: form });
        addr = r.address;
        setAddresses((list) => [r.address, ...list]);
        setAddressId(r.address.id);
        setAdding(false);
      }
      const name = customer.name || addr.fullName;
      if (email !== customer.email || name !== customer.name) await api("/api/account/profile", { method: "PATCH", json: { name, ...(email !== customer.email ? { email } : {}) } }).catch(() => {});
      const r = await api<{ orderNumber: string; razorpay?: Record<string, unknown> }>("/api/checkout", {
        method: "POST",
        json: {
          addressId: addr.id, name, email, method, paymentMethod: effectivePay, note: note || undefined,
          billing: {
            ...(sameBilling
              ? { name: addr.fullName, phone: addr.phone, address: [addr.house, addr.street, addr.area].filter(Boolean).join(", "), city: addr.city, state: addr.state, pincode: addr.pincode }
              : { name: billing.name, phone: billing.phone, address: billing.address, city: billing.city, state: billing.state, pincode: billing.pincode }),
            gstin: gstOpen ? billing.gstin : "",
            businessName: gstOpen ? billing.businessName : "",
          },
        },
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
    const enabled = isEnabled(k);
    const on = effectivePay === k;
    return (
      <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition sm:p-4", on ? "border-ink bg-mist/60 shadow-soft" : "border-line hover:border-ink/30", !enabled && "cursor-not-allowed opacity-50")}>
        <input type="radio" name="pay" className="size-4 accent-[#231c20]" disabled={!enabled} checked={on} onChange={() => setPay(k)} />
        <Icon className="size-5 shrink-0 text-champagne-deep" strokeWidth={1.6} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-xs text-muted">{enabled ? text : k === "COD" ? "Not available for this order / PIN code" : "Coming soon"}</span>
        </span>
        {on && lastPayment === k && <span className="hidden rounded-full bg-champagne-light px-2 py-0.5 text-[11px] text-champagne-deep sm:inline">Last used</span>}
      </label>
    );
  };

  const total = cart ? formatINR(cart.totals.total) : "";
  const canPlace = !busy && !!cart && !cart.hasIssues && !!effectivePay && pinInfo?.serviceable !== false;

  return (
    <div className="mt-5 grid items-start gap-5 pb-32 lg:mt-6 lg:grid-cols-[1fr_400px] lg:gap-10 lg:pb-0">
      <div className="space-y-4">
        <Section
          icon={MapPin}
          title="Deliver to"
          action={
            selected && !choosing ? (
              <button onClick={() => setChoosing(true)} className="rounded-full px-3 py-1.5 text-sm font-medium text-champagne-deep hover:bg-mist">
                Change
              </button>
            ) : null
          }
        >
          {selected && !choosing && (
            <div className="rounded-2xl bg-mist/70 p-4 text-sm">
              <p className="font-medium">
                {selected.fullName} {selected.label && <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-normal text-muted">{selected.label}</span>}
              </p>
              <p className="mt-1 text-ink-soft">
                {selected.house}, {selected.street}, {selected.area}, {selected.city} – {selected.pincode}
              </p>
              <p className="text-ink-soft">+91 {selected.phone}</p>
              {pinInfo && <p className={cn("mt-2 flex items-center gap-1.5", pinInfo.serviceable ? "text-success" : "text-danger")}>{pinInfo.serviceable ? <Truck className="size-4" /> : <MapPin className="size-4" />} {pinInfo.serviceable ? `Arrives by ${eta(method === "express" ? baseDays - shipping.expressDaysSaved : baseDays)}` : pinInfo.message}</p>}
            </div>
          )}

          {choosing && !adding && (
            <div className="space-y-2.5">
              {addresses.map((a) => (
                <label key={a.id} className={cn("flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition", addressId === a.id ? "border-ink bg-mist/60" : "border-line hover:border-ink/30")}>
                  <input
                    type="radio"
                    name="addr"
                    className="mt-1 size-4 accent-[#231c20]"
                    checked={addressId === a.id}
                    onChange={() => {
                      setAddressId(a.id);
                      setChoosing(false);
                    }}
                  />
                  <span className="text-sm">
                    <span className="font-medium">{a.fullName}</span> {a.label && <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[11px] text-muted">{a.label}</span>}
                    <span className="mt-0.5 block text-ink-soft">
                      {a.house}, {a.street}, {a.area}, {a.city} – {a.pincode}
                    </span>
                  </span>
                </label>
              ))}
              <button
                className="btn-outline btn-sm"
                onClick={() => {
                  setAdding(true);
                  setChoosing(false);
                  setForm(emptyAddress(customer.name, customer.phone));
                }}
              >
                <Plus className="size-4" /> Add new address
              </button>
            </div>
          )}

          {adding && (
            <form id="address-form" noValidate onSubmit={(e) => (e.preventDefault(), placeOrder())} className="grid grid-cols-2 gap-3 sm:gap-4">
              {(
                [
                  ["pincode", "PIN code", "postal-code", 1],
                  ["phone", "Mobile number", "tel-national", 1],
                  ["fullName", "Full name", "name", 2],
                  ["house", "House / flat no.", "address-line1", 1],
                  ["street", "Street", "address-line2", 1],
                  ["area", "Area / locality", "address-level3", 2],
                  ["city", "City", "address-level2", 1],
                  ["district", "District", "", 1],
                ] as const
              ).map(([k, label, ac, span]) => (
                <Field
                  key={k}
                  id={`ad-${k}`}
                  label={label}
                  required
                  value={form[k]}
                  onChange={(v) => setForm((f) => ({ ...f, [k]: v }))}
                  check={addressRules[k]}
                  clean={k === "phone" ? cleanMobile : k === "pincode" ? (v) => onlyDigits(v, 6) : undefined}
                  showErrors={showErrors}
                  autoComplete={ac || undefined}
                  inputMode={k === "phone" || k === "pincode" ? "numeric" : undefined}
                  type={k === "phone" ? "tel" : "text"}
                  maxLength={k === "phone" ? 14 : k === "pincode" ? 6 : 120}
                  prefix={k === "phone" ? "+91" : undefined}
                  hint={k === "pincode" && pinInfo ? <span className={pinInfo.serviceable ? "text-success" : "text-danger"}>{pinInfo.serviceable ? `Delivers in about ${pinInfo.deliveryDays} days` : pinInfo.message}</span> : undefined}
                  className={span === 2 ? "col-span-2" : "col-span-2 sm:col-span-1"}
                />
              ))}
              <Field id="ad-state" as="select" label="State" required options={STATE_NAMES} value={form.state} onChange={(v) => setForm((f) => ({ ...f, state: v }))} check={checkState} showErrors={showErrors} className="col-span-2 sm:col-span-1" />
              <div className="col-span-2 sm:col-span-1">
                <label className="label" htmlFor="ad-landmark">Landmark (optional)</label>
                <input id="ad-landmark" maxLength={120} value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value.replace(/[<>{}]/g, "") })} className="input" />
              </div>
              <div className="col-span-2 flex flex-wrap items-center gap-2">
                {["Home", "Work", "Other"].map((l) => (
                  <button key={l} type="button" onClick={() => setForm({ ...form, label: l })} className={cn("chip", form.label === l && "chip-active")}>
                    {l}
                  </button>
                ))}
                {addresses.length > 0 && (
                  <button
                    type="button"
                    className="ml-auto text-sm text-ink-soft underline-offset-2 hover:underline"
                    onClick={() => {
                      setAdding(false);
                      setAddressId(addresses[0].id);
                    }}
                  >
                    Use a saved address
                  </button>
                )}
              </div>
              <button type="submit" className="sr-only" tabIndex={-1}>Place order</button>
            </form>
          )}
        </Section>

        <Section icon={Receipt} title="Billing details">
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" id="bl-same" className="size-4 accent-[#231c20]" checked={sameBilling} onChange={(e) => setSameBilling(e.target.checked)} />
            <span>Billing address is the same as delivery</span>
          </label>
          {!sameBilling && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4">
              <Field id="bl-name" label="Name on the bill" required autoComplete="billing name" maxLength={80} value={billing.name} onChange={setB("name")} check={billingRules.name} showErrors={showErrors} className="col-span-2 sm:col-span-1" />
              <Field id="bl-phone" label="Contact number" required type="tel" inputMode="numeric" prefix="+91" autoComplete="billing tel-national" maxLength={14} value={billing.phone} onChange={setB("phone")} clean={cleanMobile} check={billingRules.phone} showErrors={showErrors} className="col-span-2 sm:col-span-1" />
              <Field id="bl-address" as="textarea" label="Billing address" required autoComplete="billing street-address" maxLength={250} placeholder="Door no., street, area" value={billing.address} onChange={setB("address")} check={billingRules.address} showErrors={showErrors} className="col-span-2" />
              <Field id="bl-city" label="City" required autoComplete="billing address-level2" maxLength={60} value={billing.city} onChange={setB("city")} check={billingRules.city} showErrors={showErrors} className="col-span-2 sm:col-span-1" />
              <Field id="bl-pincode" label="PIN code" required inputMode="numeric" autoComplete="billing postal-code" maxLength={6} value={billing.pincode} onChange={setB("pincode")} clean={(v) => onlyDigits(v, 6)} check={billingRules.pincode} showErrors={showErrors} className="col-span-2 sm:col-span-1" />
              <Field id="bl-state" as="select" label="State" required options={STATE_NAMES} value={billing.state} onChange={setB("state")} check={billingRules.state} showErrors={showErrors} className="col-span-2" />
            </div>
          )}
          {gstOpen ? (
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-mist/60 p-4 sm:gap-4">
              <Field
                id="bl-gstin" label="GST number" optional maxLength={15} autoComplete="off" placeholder="33ABCDE1234F1Z5"
                value={billing.gstin} onChange={setB("gstin")} clean={cleanGstin}
                check={(v) => checkGstin(v, { state: sameBilling ? (selected?.state ?? form.state) : billing.state })}
                showErrors={showErrors} hint={formatGstinHint(billing.gstin) || "For a GST invoice in your business name"}
                className="col-span-2 sm:col-span-1"
              />
              <Field id="bl-business" label="Business name" optional autoComplete="organization" maxLength={100} value={billing.businessName} onChange={setB("businessName")} check={businessRule} showErrors={showErrors} hint="As registered for GST" className="col-span-2 sm:col-span-1" />
              <button type="button" className="col-span-2 justify-self-start text-sm text-ink-soft underline-offset-2 hover:underline" onClick={() => { setGstOpen(false); setBilling((b) => ({ ...b, gstin: "", businessName: "" })); }}>
                Remove GST details
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setGstOpen(true)} className="mt-3 inline-flex items-center gap-1.5 rounded-full px-1 text-sm font-medium text-champagne-deep hover:underline">
              <Plus className="size-4" /> Add GST number for a business invoice (optional)
            </button>
          )}
        </Section>

        <Section icon={Truck} title="Delivery">
          <div className={cn("grid gap-2.5", shipping.expressEnabled && "grid-cols-2")} role="radiogroup" aria-label="Delivery speed">
            <label className={cn("flex cursor-pointer flex-col rounded-2xl border p-3.5 transition sm:p-4", method === "standard" ? "border-ink bg-mist/60 shadow-soft" : "border-line hover:border-ink/30")}>
              <span className="flex items-center gap-2 font-medium">
                <input type="radio" name="ship" className="size-4 accent-[#231c20]" checked={method === "standard"} onChange={() => setMethod("standard")} /> Standard
              </span>
              <span className="mt-1 pl-6 text-[13px] text-ink-soft">By {eta(baseDays)}</span>
            </label>
            {shipping.expressEnabled && (
              <label className={cn("flex cursor-pointer flex-col rounded-2xl border p-3.5 transition sm:p-4", method === "express" ? "border-ink bg-mist/60 shadow-soft" : "border-line hover:border-ink/30")}>
                <span className="flex items-center gap-2 font-medium">
                  <input type="radio" name="ship" className="size-4 accent-[#231c20]" checked={method === "express"} onChange={() => setMethod("express")} /> Express <Zap className="size-3.5 text-champagne-deep" />
                </span>
                <span className="mt-1 pl-6 text-[13px] text-ink-soft">
                  By {eta(baseDays - shipping.expressDaysSaved)} · +{formatINR(shipping.expressFee)}
                </span>
              </label>
            )}
          </div>
        </Section>

        <Section icon={Wallet} title="Payment">
          {!onlineConfigured && <p className="mb-3 rounded-xl bg-champagne-light/50 px-4 py-3 text-sm text-ink-soft">Online payments (UPI, cards, net banking) are being set up. Cash on Delivery is available now.</p>}
          <div className="grid gap-2.5">
            <PayOption k="UPI" icon={Smartphone} title="UPI" text="Google Pay, PhonePe, Paytm & any UPI app" />
            <PayOption k="CARD" icon={CreditCard} title="Credit / debit card" text="Visa, Mastercard, RuPay" />
            <PayOption k="NETBANKING" icon={Building2} title="Net banking" text="All major Indian banks" />
            <PayOption k="COD" icon={Banknote} title="Cash on Delivery" text={cart?.totals.codFee ? `Pay at your door · ${formatINR(cart.totals.codFee)} handling fee` : "Pay with cash or UPI at your door"} />
          </div>
          <details id="co-more" className="group mt-4">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
              <ChevronDown className="size-4 transition group-open:rotate-180" /> Add delivery instructions or an email for your receipt
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="co-note">Delivery instructions</label>
                <input id="co-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value.replace(/[<>{}]/g, ""))} placeholder="e.g. Call before delivery" className="input" />
              </div>
              <Field id="co-email" label="Email" optional type="email" inputMode="email" autoComplete="email" maxLength={120} value={email} onChange={(v) => setEmail(v.trim())} check={(v) => checkEmail(v, false)} showErrors={showErrors} />
            </div>
          </details>
        </Section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-32">
        <div className="rounded-[24px] border border-line bg-white p-5 shadow-soft">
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
          {error && <p className="mt-4 rounded-xl bg-danger/5 p-3 text-sm text-danger" role="alert">{error}</p>}
          <p className="mt-4 hidden text-center text-xs text-muted lg:block">
            By placing your order you agree to our{" "}
            <Link href="/pages/terms-and-conditions" className="underline">terms</Link> and{" "}
            <Link href="/pages/returns-and-refunds" className="underline">returns policy</Link>.
          </p>
        </div>

        {/* One pay button: a sticky bar on phones and tablets, inside the summary on desktop. */}
        <div className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <div className="mx-auto flex max-w-2xl items-center gap-3 lg:block">
            <div className="lg:hidden">
              <p className="text-[11px] text-muted">Total</p>
              <p className="text-lg font-semibold leading-tight">{total}</p>
            </div>
            {pendingPayment && !busy ? (
              <button className="btn-gold h-14 flex-1 lg:w-full" onClick={() => { setBusy(true); setError(""); openRazorpay(pendingPayment.orderNumber, pendingPayment.options); }}>
                Retry payment
              </button>
            ) : (
              <button className="btn-gold h-14 flex-1 text-[15px] lg:w-full" disabled={!canPlace} onClick={placeOrder} data-testid="place-order">
                {busy ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
                {effectivePay === "COD" ? <>Place order<span className="hidden lg:inline"> · {total}</span></> : <>Pay {total}</>}
              </button>
            )}
          </div>
          <p className="mt-2 hidden items-center justify-center gap-1.5 text-xs text-muted lg:flex">
            <ShieldCheck className="size-4 text-success" /> Secure checkout · 7-day easy returns
          </p>
        </div>
      </aside>
    </div>
  );
}
