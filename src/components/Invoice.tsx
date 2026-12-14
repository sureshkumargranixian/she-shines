import { withBase } from "@/lib/base-path";
import { Download } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { formatDate, formatINR } from "@/lib/utils";
import { paise } from "@/lib/tax";
import { buildInvoice, type InvoiceOrder } from "@/lib/invoice-data";
import { PrintButton } from "./PrintButton";

/** Web invoice (printable). The PDF at `pdfHref` is built from the same data. */
export async function Invoice({ order, pdfHref }: { order: InvoiceOrder; pdfHref?: string }) {
  const inv = buildInvoice(order, await getSettings());
  const { seller, bill, ship, totals } = inv;
  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-[13px] text-ink sm:p-10 print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-ink-soft">{inv.issued ? "Download the PDF, or print this page." : "The invoice is issued once the payment is received."}</p>
        <div className="flex flex-wrap gap-2">
          {inv.issued && pdfHref && (
            <a href={withBase(pdfHref)} download className="btn-gold btn-sm" data-testid="download-invoice-pdf">
              <Download className="size-4" /> Download PDF
            </a>
          )}
          <PrintButton />
        </div>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
        <div className="min-w-0 max-w-sm" data-testid="invoice-seller">
          <p className="font-display text-2xl">{seller.name}</p>
          {seller.legalName && seller.legalName !== seller.name && <p className="text-ink-soft">{seller.legalName}</p>}
          <p className="mt-2 text-ink-soft">{seller.address}</p>
          <p className="text-ink-soft">Phone: {seller.phone}</p>
          <p className="break-all text-ink-soft">Email: {seller.email}</p>
          {seller.website && <p className="break-all text-ink-soft">Web: {seller.website}</p>}
          {seller.gstin && <p className="mt-1 font-medium">GSTIN: {seller.gstin}</p>}
        </div>
        <div className="sm:text-right">
          <h1 className="font-display text-3xl">{inv.title}</h1>
          {inv.number ? (
            <p className="mt-2">Invoice no. <b data-testid="invoice-number">{inv.number}</b></p>
          ) : (
            <p className="mt-2 text-ink-soft">Not an invoice yet</p>
          )}
          <p>Invoice date {formatDate(inv.date)}</p>
          <p className="text-ink-soft">Order {inv.orderNumber} · {formatDate(inv.orderDate)}</p>
        </div>
      </div>
      <div className="grid gap-6 border-b border-line py-6 sm:grid-cols-3">
        <div className="min-w-0" data-testid="invoice-bill-to">
          <p className="mb-1 font-medium">Bill to</p>
          <p className="text-ink-soft">
            {bill.business && <><b className="font-medium text-ink">{bill.business}</b><br /></>}
            {bill.name}<br />{bill.address}<br />{bill.cityLine}<br />+91 {bill.phone}
          </p>
          {bill.gstin && <p className="mt-1 font-medium">GSTIN: {bill.gstin}</p>}
        </div>
        <div className="min-w-0">
          <p className="mb-1 font-medium">Ship to</p>
          <p className="text-ink-soft">{ship.name}<br />{ship.address}<br />{ship.cityLine}<br />+91 {ship.phone}</p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="mb-1 font-medium">Payment</p>
          <p className="text-ink-soft">{inv.payment.method}<br />Status: {inv.payment.status}</p>
          <p className="mt-2 text-ink-soft">Place of supply: {inv.placeOfSupply}</p>
        </div>
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead>
            <tr className="border-b border-line text-left text-ink-soft">
              <th className="py-2">Item</th>
              <th className="py-2">HSN</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Taxable value</th>
              <th className="py-2 text-right">GST</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b border-line/60 align-top">
                <td className="py-2">{l.name}<span className="block text-xs text-muted">{l.sku} · {formatINR(l.unitPrice)} each</span></td>
                <td className="py-2">{l.hsn || "—"}</td>
                <td className="py-2 text-right">{l.qty}</td>
                <td className="py-2 text-right">₹{paise(l.taxable)}</td>
                <td className="py-2 text-right">₹{paise(l.gst)}<span className="block text-xs text-muted">{l.rate}%</span></td>
                <td className="py-2 text-right">{formatINR(l.amount)}</td>
              </tr>
            ))}
            {inv.charges && (
              <tr className="border-b border-line/60">
                <td className="py-2">{inv.charges.label}</td>
                <td className="py-2">—</td>
                <td className="py-2 text-right">1</td>
                <td className="py-2 text-right">₹{paise(inv.charges.taxable)}</td>
                <td className="py-2 text-right">₹{paise(inv.charges.gst)}<span className="block text-xs text-muted">{inv.charges.rate}%</span></td>
                <td className="py-2 text-right">{formatINR(inv.charges.amount)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-56 flex-1">
          <p className="mb-1 font-medium">GST summary</p>
          <table className="w-full max-w-sm text-xs">
            <thead><tr className="text-left text-ink-soft"><th className="py-1">Rate</th><th className="py-1 text-right">Taxable</th>{inv.inter ? <th className="py-1 text-right">IGST</th> : <><th className="py-1 text-right">CGST</th><th className="py-1 text-right">SGST</th></>}</tr></thead>
            <tbody>
              {inv.summary.map((r) => (
                <tr key={r.rate} className="border-t border-line/60">
                  <td className="py-1">{r.rate}%</td>
                  <td className="py-1 text-right">₹{paise(r.taxable)}</td>
                  {inv.inter ? <td className="py-1 text-right">₹{paise(r.igst)}</td> : <><td className="py-1 text-right">₹{paise(r.cgst)}</td><td className="py-1 text-right">₹{paise(r.sgst)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">{inv.supplyNote} Discounts reduce the taxable value.</p>
        </div>
        <dl className="w-64 space-y-1">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(totals.subtotal)}</dd></div>
          {totals.discount > 0 && <div className="flex justify-between"><dt>Discount ({totals.coupon})</dt><dd>−{formatINR(totals.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{formatINR(totals.shipping)}</dd></div>
          {totals.cod > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatINR(totals.cod)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-1 text-base font-semibold"><dt>Total</dt><dd>{formatINR(totals.total)}</dd></div>
          <div className="flex justify-between text-xs text-ink-soft"><dt>Taxable value</dt><dd>₹{paise(totals.taxable)}</dd></div>
          <div className="flex justify-between text-xs text-ink-soft"><dt>GST included</dt><dd>₹{paise(totals.gst)}</dd></div>
        </dl>
      </div>
      <p className="mt-4 border-t border-line pt-3 text-xs"><span className="text-ink-soft">Amount in words:</span> <b className="font-medium">{inv.inWords}</b></p>
      <p className="mt-10 text-center text-xs text-muted">All prices include GST. Thank you for shopping with {seller.name}.</p>
    </div>
  );
}
