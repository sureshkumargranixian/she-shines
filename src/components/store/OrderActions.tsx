"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { api, useStore } from "./StoreProvider";

const REASONS = ["Received a damaged item", "Received the wrong item", "Doesn't match the photos", "Size / fit issue", "Quality not as expected", "Changed my mind"];

export function OrderActions({ orderNumber, canCancel, canReturn, items }: { orderNumber: string; canCancel: boolean; canReturn: boolean; items: string[] }) {
  const router = useRouter();
  const { toast } = useStore();
  const [mode, setMode] = useState<"cancel" | "return" | null>(null);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!canCancel && !canReturn) return null;

  async function submit() {
    if (!reason) return setError("Please choose a reason");
    setBusy(true);
    setError("");
    try {
      await api(`/api/account/orders/${orderNumber}/${mode}`, { method: "POST", json: { reason, details } });
      toast(mode === "cancel" ? "Order cancelled" : "Return requested — we'll contact you to arrange pickup");
      setMode(null);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <>
      {canCancel && (
        <button onClick={() => setMode("cancel")} className="btn-outline btn-sm hover:border-danger hover:text-danger">
          Cancel order
        </button>
      )}
      {canReturn && (
        <button onClick={() => setMode("return")} className="btn-outline btn-sm">
          Return / refund
        </button>
      )}
      {mode && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="oa-title">
          <div className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-sm" onClick={() => setMode(null)} />
          <div className="relative w-full max-w-md animate-sheet-up rounded-t-[28px] bg-white p-6 shadow-lift sm:rounded-[28px]">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="oa-title" className="font-display text-2xl">{mode === "cancel" ? "Cancel this order?" : "Request a return"}</h2>
              <button aria-label="Close" onClick={() => setMode(null)} className="grid size-9 place-items-center rounded-full hover:bg-mist">
                <X className="size-5" />
              </button>
            </div>
            {mode === "return" && <p className="mb-3 text-sm text-ink-soft">Items: {items.join(", ")}</p>}
            <label className="label" htmlFor="oa-reason">Reason</label>
            <select id="oa-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="input">
              <option value="">Choose a reason</option>
              {(mode === "cancel" ? ["Ordered by mistake", "Found a better price", "Delivery is too slow", "Want to change items or address", "Other"] : REASONS).map((r) => <option key={r}>{r}</option>)}
            </select>
            <label className="label mt-3" htmlFor="oa-details">Details (optional)</label>
            <textarea id="oa-details" rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} className="input" />
            {error && <p className="mt-2 text-sm text-danger">{error}</p>}
            <div className="mt-5 flex gap-3">
              <button className="btn-ghost flex-1" onClick={() => setMode(null)}>Keep order</button>
              <button className="btn-primary flex-1" disabled={busy} onClick={submit}>
                {busy && <Loader2 className="size-4 animate-spin" />} {mode === "cancel" ? "Cancel order" : "Submit request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
