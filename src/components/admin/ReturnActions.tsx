"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { adminApi, toast } from "./client";

const NEXT: Record<string, [string, string][]> = {
  REQUESTED: [["APPROVED", "Approve"], ["REJECTED", "Reject"]],
  APPROVED: [["PICKED_UP", "Mark picked up"], ["REFUNDED", "Refund now"], ["REJECTED", "Reject"]],
  PICKED_UP: [["REFUNDED", "Refund"]],
  REJECTED: [["APPROVED", "Re-open & approve"]],
  REFUNDED: [],
};

export function ReturnActions({ id, status, total, note }: { id: string; status: string; total: number; note: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState(total);
  const [adminNote, setNote] = useState(note);
  const [busy, setBusy] = useState("");
  const next = NEXT[status] || [];
  if (!next.length) return null;
  async function go(s: string) {
    if (s === "REFUNDED" && !confirm(`Refund ₹${amount} for this return?`)) return;
    setBusy(s);
    try {
      await adminApi(`/api/admin/returns/${id}`, { method: "PATCH", body: { status: s, refundAmount: amount, adminNote } });
      toast("Return updated");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="w-full space-y-2 lg:w-72">
      <input className="input" placeholder="Note for your team" aria-label="Return note" value={adminNote} onChange={(e) => setNote(e.target.value)} />
      {next.some(([s]) => s === "REFUNDED") && (
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
          <input type="number" min={1} className="input pl-8" aria-label="Refund amount" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {next.map(([s, l], i) => (
          <button key={s} onClick={() => go(s)} disabled={!!busy} className={i === 0 ? "btn-primary btn-sm" : "btn-outline btn-sm"}>{busy === s && <Loader2 className="size-4 animate-spin" />} {l}</button>
        ))}
      </div>
    </div>
  );
}
