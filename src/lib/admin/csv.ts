/** Prevents spreadsheet formula injection when exported files are opened in Excel. */
export function csvSafe(v: unknown) {
  if (typeof v === "number") return v;
  const s = String(v ?? "");
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}
