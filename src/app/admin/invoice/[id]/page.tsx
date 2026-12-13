import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { Invoice } from "@/components/Invoice";

export const metadata = { title: "Invoice" };

export default async function AdminInvoice({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("orders");
  const order = await db.order.findUnique({ where: { id: (await params).id }, include: { items: true } });
  if (!order) notFound();
  return <div className="bg-white print:bg-white"><Invoice order={order} /></div>;
}
