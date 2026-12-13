import Papa from "papaparse";
import { readSheet } from "read-excel-file/node";
import { ok, fail, handler } from "@/lib/api";
import { requireAdminApi, audit } from "@/lib/auth/admin";
import { importRows } from "@/lib/admin/products";

export const POST = handler(async (req: Request) => {
  const admin = await requireAdminApi("catalog");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "Choose a CSV or Excel file");
  if (file.size > 5 * 1024 * 1024) return fail(413, "File is larger than 5 MB");
  const buf = Buffer.from(await file.arrayBuffer());
  let rows: Record<string, unknown>[];
  const isXlsx = buf.subarray(0, 2).toString() === "PK";
  if (isXlsx) {
    const sheet = await readSheet(buf);
    const [head, ...body] = sheet as unknown as unknown[][];
    if (!head) return fail(400, "The spreadsheet is empty");
    rows = body.map((r) => Object.fromEntries(head.map((h, i) => [String(h), r[i] ?? ""])));
  } else {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
    rows = parsed.data.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" ? v.replace(/^'(?=[=+\-@])/, "") : v])));
  }
  if (rows.length > 2000) return fail(400, "Import up to 2,000 rows at a time");
  const result = await importRows(rows);
  await audit(admin.id, "import", "product", undefined, `created ${result.created}, updated ${result.updated}, errors ${result.errors.length}`);
  return ok(result);
});
