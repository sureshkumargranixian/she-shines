"use client";
import { useRouter } from "next/navigation";
import { adminApi, toast } from "./client";

export function CustomerStatusButton({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const blocked = status === "BLOCKED";
  async function go() {
    if (!blocked && !confirm("Block this customer? They won't be able to sign in or place orders.")) return;
    try {
      await adminApi(`/api/admin/customers/${id}`, { method: "PATCH", body: { status: blocked ? "ACTIVE" : "BLOCKED" } });
      toast(blocked ? "Customer unblocked" : "Customer blocked");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }
  return <button onClick={go} className={blocked ? "btn-outline btn-sm" : "btn-ghost btn-sm text-danger"}>{blocked ? "Unblock" : "Block customer"}</button>;
}
