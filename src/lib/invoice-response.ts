import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { buildInvoice } from "@/lib/invoice-data";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { ensureInvoiceNumber } from "@/lib/invoices";
import { invoiceFileName } from "@/lib/invoice-number";
import { fail } from "@/lib/api";

/** Builds the PDF response for an order the caller is allowed to see. */
export async function invoicePdfResponse(orderId: string, opts: { inline?: boolean } = {}) {
  const head = await db.order.findUnique({ where: { id: orderId }, select: { id: true, status: true, invoiceNumber: true } });
  if (!head) return fail(404, "Order not found");
  const number = await ensureInvoiceNumber(head);
  if (!number) return fail(409, "The invoice is issued once the payment is received.");
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  const pdf = await renderInvoicePdf(buildInvoice(order, await getSettings()));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-length": String(pdf.length),
      "content-disposition": `${opts.inline ? "inline" : "attachment"}; filename="${invoiceFileName(number)}"`,
      "cache-control": "private, no-store",
    },
  });
}
