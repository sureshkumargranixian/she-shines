"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { adminApi, toast } from "./client";
import { Panel, humanize } from "./ui";

type O = { id: string; status: string; next: string[]; courier: string; trackingNumber: string; trackingUrl: string; estimatedDelivery: string; adminNote: string; refundable: number; paymentMethod: string };

export function OrderAdminActions({ order }: { order: O }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState(order.next[0] || "");
  const [note, setNote] = useState("");
  const [t, setT] = useState({ courier: order.courier, trackingNumber: order.trackingNumber, trackingUrl: order.trackingUrl, estimatedDelivery: order.estimatedDelivery });
  const [adminNote, setAdminNote] = useState(order.adminNote);
  const [refund, setRefund] = useState({ amount: order.refundable, reason: "" });

  async function act(action: string, body: Record<string, unknown>, msg: string) {
    if (action === "status" && body.status === "CANCELLED" && !confirm("Cancel this order? Stock will be returned to inventory.")) return;
    if (action === "refund" && !confirm(`Refund ₹${body.amount}?${order.paymentMethod === "COD" ? " This records a manual refund — pay the customer back by UPI/bank." : " The money is sent back through Razorpay."}`)) return;
    setBusy(action);
    try {
      await adminApi(`/api/admin/orders/${order.id}`, { body: { action, ...body } });
      toast(msg);
      setNote("");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  }
  const spin = (a: string) => busy === a && <Loader2 className="size-4 animate-spin" />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title="Update status">
        {order.next.length ? (
          <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), act("status", { status, note }, `Order marked ${humanize(status).toLowerCase()}`))}>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="New status">
              {order.next.map((s) => (
                <button type="button" key={s} role="radio" aria-checked={status === s} onClick={() => setStatus(s)} className={status === s ? "chip chip-active" : "chip"}>{humanize(s)}</button>
              ))}
            </div>
            <input className="input" placeholder="Note (optional, shown in the timeline)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Status note" />
            <button className="btn-primary btn-sm" disabled={!!busy || !status}>{spin("status")} Update status</button>
            <p className="text-xs text-muted">Customers get an SMS when an order ships, is out for delivery, delivered or cancelled (if SMS is set up).</p>
          </form>
        ) : (
          <p className="text-sm text-muted">This order is complete — no further status changes.</p>
        )}
      </Panel>
      <Panel title="Shipping & tracking">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => (e.preventDefault(), act("tracking", t, "Tracking saved"))}>
          <input className="input" placeholder="Courier (e.g. Delhivery)" aria-label="Courier" value={t.courier} onChange={(e) => setT({ ...t, courier: e.target.value })} />
          <input className="input" placeholder="Tracking number" aria-label="Tracking number" value={t.trackingNumber} onChange={(e) => setT({ ...t, trackingNumber: e.target.value })} />
          <input className="input sm:col-span-2" placeholder="Tracking link (https://…)" aria-label="Tracking link" value={t.trackingUrl} onChange={(e) => setT({ ...t, trackingUrl: e.target.value })} />
          <label className="text-xs text-muted sm:col-span-2">Estimated delivery
            <input type="date" className="input mt-1" value={t.estimatedDelivery} onChange={(e) => setT({ ...t, estimatedDelivery: e.target.value })} />
          </label>
          <button className="btn-outline btn-sm w-fit" disabled={!!busy}>{spin("tracking")} Save tracking</button>
        </form>
      </Panel>
      <Panel title="Refund">
        {order.refundable > 0 ? (
          <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), act("refund", refund, "Refund recorded"))}>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
              <input type="number" min={1} max={order.refundable} className="input pl-8" aria-label="Refund amount" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: Number(e.target.value) })} />
            </div>
            <input className="input" placeholder="Reason" aria-label="Refund reason" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} />
            <button className="btn-outline btn-sm" disabled={!!busy}>{spin("refund")} Refund up to ₹{order.refundable}</button>
          </form>
        ) : (
          <p className="text-sm text-muted">Refunds are available once an order is paid (or a COD order is delivered).</p>
        )}
      </Panel>
      <Panel title="Internal note">
        <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), act("note", { adminNote }, "Note saved"))}>
          <textarea className="input min-h-24 py-2.5" placeholder="Only your team sees this" aria-label="Internal note" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
          <button className="btn-outline btn-sm" disabled={!!busy}>{spin("note")} Save note</button>
        </form>
      </Panel>
    </div>
  );
}
