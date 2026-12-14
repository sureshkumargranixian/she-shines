/**
 * Invoice number format, shared by the server (issuing numbers) and the admin preview.
 * GST rules: at most 16 characters, only letters, digits, "-" and "/", unique and
 * consecutive within a financial year (1 April – 31 March).
 */
export type InvoiceSeriesSettings = {
  prefix: string;
  /** "long" = 2026-27, "short" = 26-27, "none" = one running series that never resets */
  fyFormat: "long" | "short" | "none";
  separator: "/" | "-";
  padding: number;
};

export const INVOICE_MAX_LENGTH = 16;

/** Indian financial year of a date, in IST. 14 Dec 2026 → 2026 (i.e. 2026-27). */
export function fyStartYear(d: Date) {
  const ist = new Date(d.getTime() + 330 * 60000);
  return ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
}

export function fyLabel(d: Date, format: InvoiceSeriesSettings["fyFormat"]) {
  if (format === "none") return "";
  const y = fyStartYear(d);
  const next = String((y + 1) % 100).padStart(2, "0");
  return format === "long" ? `${y}-${next}` : `${String(y % 100).padStart(2, "0")}-${next}`;
}

/** Counter key: numbering restarts when the prefix or financial year changes. */
export const seriesKey = (s: InvoiceSeriesSettings, d: Date) => [s.prefix, fyLabel(d, s.fyFormat)].filter(Boolean).join("|") || "default";

export function formatInvoiceNumber(s: InvoiceSeriesSettings, d: Date, n: number) {
  return [s.prefix, fyLabel(d, s.fyFormat), String(n).padStart(s.padding, "0")].filter(Boolean).join(s.separator);
}

/** Checks the settings, and that numbers up to `upTo` still fit in 16 characters. Returns an error or "". */
export function checkInvoiceSeries(s: InvoiceSeriesSettings, upTo = 1) {
  if (!/^[A-Z0-9]{0,6}$/.test(s.prefix)) return "Prefix: up to 6 capital letters or digits (e.g. SS)";
  if (!["long", "short", "none"].includes(s.fyFormat)) return "Choose a financial-year format";
  if (s.separator !== "/" && s.separator !== "-") return "Separator must be / or -";
  if (!Number.isInteger(s.padding) || s.padding < 3 || s.padding > 8) return "Digits: between 3 and 8";
  const longest = formatInvoiceNumber(s, new Date(), Math.max(upTo, 10 ** s.padding - 1));
  if (longest.length > INVOICE_MAX_LENGTH) return `Too long: ${longest} has ${longest.length} characters; GST allows ${INVOICE_MAX_LENGTH}. Use a shorter prefix, the short year or fewer digits.`;
  return "";
}

/** File-name-safe version: SS/26-27/00001 → SS-26-27-00001 */
export const invoiceFileName = (num: string) => `Invoice-${num.replace(/[^A-Za-z0-9-]+/g, "-")}.pdf`;
