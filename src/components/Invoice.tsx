import type { Order, OrderItem } from "@prisma/client";
import { companyAddress, getSettings } from "@/lib/settings";
import { stateCode } from "@/lib/india";
import { formatDate, formatINR } from "@/lib/utils";
import { paise } from "@/lib/tax";
import { PrintButton } from "./PrintButton";

/** Printable tax invoice — use the browser's "Save as PDF" to download. */
export async function Invoice({ order }: { order: Order & { items: OrderItem[] } }) {
  const s = await getSettings();
  // Seller as it was when the order was placed (older orders fall back to today's company profile).
  const seller = { ...s.company, ...((order.seller as Partial<typeof s.company> | null) || {}) };
  const gstin = seller.gstin;
  const withCode = (st: string) => (stateCode(st) ? `${st} (${stateCode(st)})` : st);
  const bill = {
    name: order.billName || order.shipName,
    business: order.billBusinessName,
    address: order.billAddress || `${order.shipHouse}, ${order.shipStreet}, ${order.shipArea}`,
    city: order.billCity || order.shipCity,
    state: order.billState || order.shipState,
    pincode: order.billPincode || order.shipPincode,
    phone: order.billPhone || order.shipPhone,
    gstin: order.billGstin,
  };
  const inter = order.interState;
  const chargesTotal = order.shippingFee + order.codFee;
  const chargesTaxable = chargesTotal * 100 - order.chargesGstPaise;
  // GST summary by rate (what a GST return needs).
  const byRate = new Map<number, { taxable: number; gst: number }>();
  for (const i of order.items) {
    const r = byRate.get(i.gstRate) || { taxable: 0, gst: 0 };
    byRate.set(i.gstRate, { taxable: r.taxable + i.taxablePaise, gst: r.gst + i.gstPaise });
  }
  if (chargesTotal > 0) {
    const rate = chargesTaxable > 0 ? Math.round((order.chargesGstPaise / chargesTaxable) * 1000) / 10 : 0;
    const r = byRate.get(rate) || { taxable: 0, gst: 0 };
    byRate.set(rate, { taxable: r.taxable + chargesTaxable, gst: r.gst + order.chargesGstPaise });
  }
  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-[13px] text-ink sm:p-10 print:p-0">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <p className="text-sm text-ink-soft">Use “Save as PDF” in the print dialog to download.</p>
        <PrintButton />
      </div>
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
        <div className="min-w-0 max-w-sm" data-testid="invoice-seller">
          <p className="font-display text-2xl">{seller.name}</p>
          {seller.legalName && seller.legalName !== seller.name && <p className="text-ink-soft">{seller.legalName}</p>}
          <p className="mt-2 text-ink-soft">{companyAddress(seller)}</p>
          <p className="text-ink-soft">Phone: {seller.phone}</p>
          <p className="break-all text-ink-soft">Email: {seller.email}</p>
          {seller.website && <p className="break-all text-ink-soft">Web: {seller.website.replace(/^https?:\/\//, "")}</p>}
          {gstin && <p className="mt-1 font-medium">GSTIN: {gstin}</p>}
        </div>
        <div className="sm:text-right">
          <h1 className="font-display text-3xl">{gstin ? "Tax invoice" : "Invoice"}</h1>
          <p className="mt-2">Invoice no. <b>INV-{order.orderNumber}</b></p>
          <p>Order {order.orderNumber}</p>
          <p>Date {formatDate(order.placedAt)}</p>
        </div>
      </div>
      <div className="grid gap-6 border-b border-line py-6 sm:grid-cols-3">
        <div className="min-w-0" data-testid="invoice-bill-to">
          <p className="mb-1 font-medium">Bill to</p>
          <p className="text-ink-soft">
            {bill.business && <><b className="font-medium text-ink">{bill.business}</b><br /></>}
            {bill.name}<br />{bill.address}<br />{bill.city}, {bill.state} – {bill.pincode}<br />+91 {bill.phone}
          </p>
          {bill.gstin && <p className="mt-1 font-medium">GSTIN: {bill.gstin}</p>}
        </div>
        <div className="min-w-0">
          <p className="mb-1 font-medium">Ship to</p>
          <p className="text-ink-soft">{order.shipName}<br />{order.shipHouse}, {order.shipStreet}, {order.shipArea}<br />{order.shipCity}{order.shipDistrict && order.shipDistrict !== order.shipCity ? `, ${order.shipDistrict}` : ""}, {order.shipState} – {order.shipPincode}<br />+91 {order.shipPhone}</p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="mb-1 font-medium">Payment</p>
          <p className="text-ink-soft">{order.paymentMethod === "COD" ? "Cash on Delivery" : order.paymentMethod}<br />Status: {order.paymentStatus.replace("_", " ").toLowerCase()}</p>
          <p className="mt-2 text-ink-soft">Place of supply: {withCode(order.shipState)}</p>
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
            {order.items.map((i) => (
              <tr key={i.id} className="border-b border-line/60 align-top">
                <td className="py-2">{i.name}{i.variantLabel ? ` (${i.variantLabel})` : ""}<span className="block text-xs text-muted">{i.sku} · {formatINR(i.price)} each</span></td>
                <td className="py-2">{i.hsnCode || "—"}</td>
                <td className="py-2 text-right">{i.quantity}</td>
                <td className="py-2 text-right">₹{paise(i.taxablePaise)}</td>
                <td className="py-2 text-right">₹{paise(i.gstPaise)}<span className="block text-xs text-muted">{i.gstRate}%</span></td>
                <td className="py-2 text-right">{formatINR(i.total)}</td>
              </tr>
            ))}
            {chargesTotal > 0 && (
              <tr className="border-b border-line/60">
                <td className="py-2">Shipping{order.codFee > 0 ? " & COD charges" : ""}</td>
                <td className="py-2">—</td>
                <td className="py-2 text-right">1</td>
                <td className="py-2 text-right">₹{paise(chargesTaxable)}</td>
                <td className="py-2 text-right">₹{paise(order.chargesGstPaise)}<span className="block text-xs text-muted">{chargesTaxable > 0 ? Math.round((order.chargesGstPaise / chargesTaxable) * 1000) / 10 : 0}%</span></td>
                <td className="py-2 text-right">{formatINR(chargesTotal)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-56 flex-1">
          <p className="mb-1 font-medium">GST summary</p>
          <table className="w-full max-w-sm text-xs">
            <thead><tr className="text-left text-ink-soft"><th className="py-1">Rate</th><th className="py-1 text-right">Taxable</th>{inter ? <th className="py-1 text-right">IGST</th> : <><th className="py-1 text-right">CGST</th><th className="py-1 text-right">SGST</th></>}</tr></thead>
            <tbody>
              {[...byRate.entries()].sort((a, b) => a[0] - b[0]).map(([rate, v]) => (
                <tr key={rate} className="border-t border-line/60">
                  <td className="py-1">{rate}%</td>
                  <td className="py-1 text-right">₹{paise(v.taxable)}</td>
                  {inter ? <td className="py-1 text-right">₹{paise(v.gst)}</td> : <><td className="py-1 text-right">₹{paise(Math.floor(v.gst / 2))}</td><td className="py-1 text-right">₹{paise(v.gst - Math.floor(v.gst / 2))}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">{inter ? "Inter-state supply: IGST." : `Intra-state supply (${seller.state}): CGST + SGST.`} Discounts reduce the taxable value.</p>
        </div>
        <dl className="w-64 space-y-1">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between"><dt>Discount ({order.couponCode})</dt><dd>−{formatINR(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{formatINR(order.shippingFee)}</dd></div>
          {order.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatINR(order.codFee)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-1 text-base font-semibold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
          <div className="flex justify-between text-xs text-ink-soft"><dt>Taxable value</dt><dd>₹{paise(order.taxablePaise)}</dd></div>
          <div className="flex justify-between text-xs text-ink-soft"><dt>GST included</dt><dd>₹{paise(order.gstPaise)}</dd></div>
        </dl>
      </div>
      <p className="mt-10 text-center text-xs text-muted">All prices include GST. Thank you for shopping with {seller.name}.</p>
    </div>
  );
}
