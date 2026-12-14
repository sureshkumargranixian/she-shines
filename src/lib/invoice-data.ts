import type { Order, OrderItem } from "@prisma/client";
import type { Settings } from "@/lib/settings";
import { companyAddress } from "@/lib/settings";
import { stateCode } from "@/lib/india";

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const below100 = (n: number) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? "-" + ONES[n % 10] : ""}`);
const below1000 = (n: number) => [n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred` : "", below100(n % 100)].filter(Boolean).join(" ");

/** Indian numbering in words: 2027 → "Two Thousand Twenty-Seven"; 150000 → "One Lakh Fifty Thousand". */
export function numberToWordsIN(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  if (crore) parts.push(`${numberToWordsIN(crore)} Crore`);
  const lakh = Math.floor((n % 1e7) / 1e5);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  const thousand = Math.floor((n % 1e5) / 1000);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  const rest = n % 1000;
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}
export const rupeesInWords = (paise: number) => {
  const r = Math.floor(paise / 100), p = paise % 100;
  return `Rupees ${numberToWordsIN(r)}${p ? ` and ${numberToWordsIN(p)} Paise` : ""} Only`;
};

export type InvoiceOrder = Order & { items: OrderItem[] };

/** Everything an invoice shows, computed once for both the web page and the PDF. */
export function buildInvoice(order: InvoiceOrder, s: Settings) {
  const seller = { ...s.company, ...((order.seller as Partial<Settings["company"]> | null) || {}) };
  const withCode = (st: string) => (stateCode(st) ? `${st} (${stateCode(st)})` : st);
  const inter = order.interState;
  const chargesTotal = order.shippingFee + order.codFee;
  const chargesTaxable = chargesTotal * 100 - order.chargesGstPaise;
  const chargesRate = chargesTaxable > 0 ? Math.round((order.chargesGstPaise / chargesTaxable) * 1000) / 10 : 0;

  const byRate = new Map<number, { taxable: number; gst: number }>();
  const add = (rate: number, taxable: number, gst: number) => {
    const r = byRate.get(rate) || { taxable: 0, gst: 0 };
    byRate.set(rate, { taxable: r.taxable + taxable, gst: r.gst + gst });
  };
  for (const i of order.items) add(i.gstRate, i.taxablePaise, i.gstPaise);
  if (chargesTotal > 0) add(chargesRate, chargesTaxable, order.chargesGstPaise);
  const summary = [...byRate.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, v]) => ({ rate, taxable: v.taxable, igst: inter ? v.gst : 0, cgst: inter ? 0 : Math.floor(v.gst / 2), sgst: inter ? 0 : v.gst - Math.floor(v.gst / 2), gst: v.gst }));

  const issued = !!order.invoiceNumber;
  return {
    issued,
    title: !issued ? "Order summary" : seller.gstin ? "Tax invoice" : "Invoice",
    number: order.invoiceNumber,
    date: order.invoiceDate ?? order.placedAt,
    orderNumber: order.orderNumber,
    orderDate: order.placedAt,
    seller: { ...seller, address: companyAddress(seller), website: seller.website?.replace(/^https?:\/\//, "") || "" },
    bill: {
      name: order.billName || order.shipName,
      business: order.billBusinessName || "",
      address: order.billAddress || `${order.shipHouse}, ${order.shipStreet}, ${order.shipArea}`,
      cityLine: `${order.billCity || order.shipCity}, ${order.billState || order.shipState} – ${order.billPincode || order.shipPincode}`,
      state: withCode(order.billState || order.shipState),
      phone: order.billPhone || order.shipPhone,
      gstin: order.billGstin || "",
    },
    ship: {
      name: order.shipName,
      address: `${order.shipHouse}, ${order.shipStreet}, ${order.shipArea}`,
      cityLine: `${order.shipCity}${order.shipDistrict && order.shipDistrict !== order.shipCity ? `, ${order.shipDistrict}` : ""}, ${order.shipState} – ${order.shipPincode}`,
      phone: order.shipPhone,
    },
    payment: {
      method: order.paymentMethod === "COD" ? "Cash on Delivery" : order.paymentMethod === "NETBANKING" ? "Net banking" : order.paymentMethod === "CARD" ? "Card" : order.paymentMethod,
      status: order.paymentStatus.replace(/_/g, " ").toLowerCase(),
    },
    placeOfSupply: withCode(order.shipState),
    inter,
    supplyNote: inter ? "Inter-state supply: IGST." : `Intra-state supply (${seller.state}): CGST + SGST.`,
    lines: order.items.map((i) => ({
      name: i.name + (i.variantLabel ? ` (${i.variantLabel})` : ""),
      sku: i.sku,
      unitPrice: i.price,
      hsn: i.hsnCode || "",
      qty: i.quantity,
      taxable: i.taxablePaise,
      gst: i.gstPaise,
      rate: i.gstRate,
      amount: i.total,
    })),
    charges: chargesTotal > 0 ? { label: `Shipping${order.codFee > 0 ? " & COD charges" : ""}`, taxable: chargesTaxable, gst: order.chargesGstPaise, rate: chargesRate, amount: chargesTotal } : null,
    summary,
    totals: {
      subtotal: order.subtotal,
      discount: order.discount,
      coupon: order.couponCode || "",
      shipping: order.shippingFee,
      cod: order.codFee,
      total: order.total,
      taxable: order.taxablePaise,
      gst: order.gstPaise,
    },
    inWords: rupeesInWords(order.total * 100),
  };
}
export type InvoiceView = ReturnType<typeof buildInvoice>;
