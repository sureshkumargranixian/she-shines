import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { Invoice } from "@/components/Invoice";
import { ensureInvoiceNumber } from "@/lib/invoices";

export const metadata = { title: "Invoice" };

export default async function AdminInvoice({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("orders");
  const id = (await params).id;
  const head = await db.order.findUnique({ where: { id }, select: { id: true, status: true, invoiceNumber: true } });
  if (!head) notFound();
  await ensureInvoiceNumber(head);
  const order = await db.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
  return <div className="bg-white print:bg-white"><Invoice order={order} pdfHref={`/api/admin/orders/${id}/invoice`} /></div>;
}
