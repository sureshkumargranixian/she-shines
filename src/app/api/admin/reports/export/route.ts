import Papa from "papaparse";
import writeXlsxFile from "write-excel-file/node";
import { fail, handler } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { parseRange } from "@/lib/admin/analytics";
import { buildReport, REPORT_TYPES, type ReportType, type Unit } from "@/lib/admin/reports";
import { csvSafe } from "@/lib/admin/csv";

export const GET = handler(async (req: Request) => {
  const admin = await requireAdminApi("reports");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const type = sp.type as ReportType;
  if (!REPORT_TYPES.some(([k]) => k === type)) return fail(400, "Unknown report");
  const unit = (["day", "week", "month", "year"].includes(sp.unit) ? sp.unit : "day") as Unit;
  const range = parseRange(sp);
  const report = await buildReport(type, range, unit);
  const name = `sheshines-${type}-${range.from.toISOString().slice(0, 10)}-to-${new Date(range.to.getTime() - 1).toISOString().slice(0, 10)}`;
  await audit(admin.id, "export", "report", undefined, `${type} (${sp.format || "csv"})`);
  if (sp.format === "xlsx") {
    const data = [
      report.columns.map((c) => ({ value: c.label, fontWeight: "bold" as const })),
      ...report.rows.map((r) => report.columns.map((c) => (typeof r[c.key] === "number" ? { type: Number, value: r[c.key] as number } : { type: String, value: String(r[c.key] ?? "") }))),
    ];
    const buf = await writeXlsxFile(data).toBuffer();
    return new Response(new Uint8Array(buf), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${name}.xlsx"` } });
  }
  const csv = Papa.unparse({ fields: report.columns.map((c) => c.label), data: report.rows.map((r) => report.columns.map((c) => csvSafe(r[c.key]))) });
  return new Response("﻿" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"` } });
});
