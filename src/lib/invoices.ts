import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatInvoiceNumber, seriesKey } from "@/lib/invoice-number";

/**
 * Issues the next invoice number to an order, once. Safe to call repeatedly and
 * concurrently: the order row is locked, and the counter is bumped with a single
 * UPDATE … RETURNING, so two orders can never get the same number.
 * `date` (default now) decides the financial year.
 */
export async function assignInvoiceNumber(orderId: string, date = new Date()) {
  const { invoice } = await getSettings();
  const series = seriesKey(invoice, date);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ invoiceNumber: string | null }[]>`SELECT "invoiceNumber" FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
        if (!rows.length) return null;
        if (rows[0].invoiceNumber) return rows[0].invoiceNumber;
        await tx.$executeRaw`INSERT INTO "InvoiceCounter" (series, last, "updatedAt") VALUES (${series}, 0, NOW()) ON CONFLICT (series) DO NOTHING`;
        const [{ last }] = await tx.$queryRaw<{ last: number }[]>`UPDATE "InvoiceCounter" SET last = last + 1, "updatedAt" = NOW() WHERE series = ${series} RETURNING last`;
        const number = formatInvoiceNumber(invoice, date, last);
        await tx.order.update({ where: { id: orderId }, data: { invoiceNumber: number, invoiceDate: date } });
        return number;
      });
    } catch (e) {
      // A number already taken (e.g. the counter was reset by hand): try the next one.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new Error("Could not issue an invoice number");
}

/**
 * Orders that are real sales get an invoice: confirmed COD orders and paid online
 * orders. Unpaid online orders (still PENDING) don't, so they never use up a number.
 * Older orders without a number get one the first time their invoice is opened.
 */
export async function ensureInvoiceNumber(order: { id: string; status: string; invoiceNumber: string | null }) {
  if (order.invoiceNumber) return order.invoiceNumber;
  if (order.status === "PENDING") return null;
  return assignInvoiceNumber(order.id);
}

/** Last number used in the current series, and what the next invoice will be called. */
export async function seriesStatus(date = new Date()) {
  const { invoice } = await getSettings();
  const series = seriesKey(invoice, date);
  const row = await db.invoiceCounter.findUnique({ where: { series } });
  const last = row?.last ?? 0;
  return { series, last, next: formatInvoiceNumber(invoice, date, last + 1), lastNumber: last ? formatInvoiceNumber(invoice, date, last) : null };
}
