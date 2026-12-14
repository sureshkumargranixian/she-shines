import type { Settings } from "@/lib/settings";

type CatTax = { gstRate: number | null; hsnCode: string | null; parent?: { gstRate: number | null; hsnCode: string | null } | null } | null | undefined;

/** Effective GST rate and HSN for a product: its own value, then its category, then the parent category, then the store default. */
export function resolveGst(p: { gstRate: number | null; hsnCode: string | null; category?: CatTax }, s: Settings) {
  const rate = p.gstRate ?? p.category?.gstRate ?? p.category?.parent?.gstRate ?? s.tax.defaultGstRate;
  const hsn = p.hsnCode || p.category?.hsnCode || p.category?.parent?.hsnCode || null;
  return { rate, hsn };
}

export const taxCategorySelect = { gstRate: true, hsnCode: true, parent: { select: { gstRate: true, hsnCode: true } } } as const;

const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");

/** Inter-state supply → IGST; same state → CGST + SGST. */
export function isInterState(shipState: string, s: Settings) {
  return norm(shipState) !== norm(s.tax.storeState || "");
}

export const paise = (p: number) => (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
