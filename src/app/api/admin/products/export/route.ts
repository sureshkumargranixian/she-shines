import Papa from "papaparse";
import writeXlsxFile from "write-excel-file/node";
import { handler } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { EXPORT_COLUMNS, exportRows } from "@/lib/admin/products";
import { csvSafe } from "@/lib/admin/csv";

export const GET = handler(async (req: Request) => {
  const admin = await requireAdminApi("catalog");
  const format = new URL(req.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const rows = await exportRows();
  const stamp = new Date().toISOString().slice(0, 10);
  await audit(admin.id, "export", "product", undefined, `${rows.length} rows (${format})`);
  if (format === "csv") {
    const csv = Papa.unparse({ fields: [...EXPORT_COLUMNS], data: rows.map((r) => EXPORT_COLUMNS.map((c) => csvSafe(r[c]))) });
    return new Response("﻿" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="sheshines-products-${stamp}.csv"` } });
  }
  const sheet = [
    EXPORT_COLUMNS.map((c) => ({ value: c, fontWeight: "bold" as const })),
    ...rows.map((r) => EXPORT_COLUMNS.map((c) => (typeof r[c] === "number" ? { type: Number, value: r[c] as number } : { type: String, value: String(r[c] ?? "") }))),
  ];
  const buf = await writeXlsxFile(sheet).toBuffer();
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="sheshines-products-${stamp}.xlsx"` },
  });
});
