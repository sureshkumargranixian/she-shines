import { z } from "zod";
import { ok, fail, handler, readJson } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { checkInvoiceSeries, formatInvoiceNumber, seriesKey } from "@/lib/invoice-number";
import { seriesStatus } from "@/lib/invoices";

const Schema = z.object({
  prefix: z.string().trim().toUpperCase().max(6),
  fyFormat: z.enum(["long", "short", "none"]),
  separator: z.enum(["/", "-"]),
  padding: z.number().int().min(3).max(8),
  /** Optional: continue from an earlier billing system. Can only move forward. */
  nextNumber: z.number().int().min(1).max(99_999_999).optional(),
});

export const GET = handler(async () => {
  await requireAdminApi("settings");
  return ok(await seriesStatus());
});

export const PUT = handler(async (req: Request) => {
  const admin = await requireAdminApi("settings");
  const b = Schema.parse(await readJson(req));
  const settings = { prefix: b.prefix, fyFormat: b.fyFormat, separator: b.separator, padding: b.padding } as const;
  const now = new Date();
  const series = seriesKey(settings, now);
  const counter = await db.invoiceCounter.findUnique({ where: { series } });
  const last = counter?.last ?? 0;
  const next = b.nextNumber ?? last + 1;
  if (next <= last) return fail(400, `Invoice numbers can't go backwards or repeat: ${formatInvoiceNumber(settings, now, last)} is already issued, so the next must be ${last + 1} or more.`);
  const err = checkInvoiceSeries(settings, next);
  if (err) return fail(400, err);
  await db.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { key: "invoice" }, create: { key: "invoice", value: settings }, update: { value: settings } });
    if (next !== last + 1) {
      // Only ever raise the counter, even if an invoice was issued meanwhile.
      await tx.$executeRaw`INSERT INTO "InvoiceCounter" (series, last, "updatedAt") VALUES (${series}, ${next - 1}, NOW())
        ON CONFLICT (series) DO UPDATE SET last = GREATEST("InvoiceCounter".last, EXCLUDED.last), "updatedAt" = NOW()`;
    }
  });
  await audit(admin.id, "update", "settings", "invoice", `Invoice series ${formatInvoiceNumber(settings, now, next)} next`);
  return ok(await seriesStatus());
});
