import path from "node:path";
import { readFileSync } from "node:fs";
import PDFDocument from "pdfkit";
import { formatDate, formatINR } from "@/lib/utils";
import { paise } from "@/lib/tax";
import type { InvoiceView } from "@/lib/invoice-data";

// Fonts with the ₹ sign, bundled in /assets/fonts (SIL Open Font License).
const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
let fonts: { regular: Buffer; semibold: Buffer; display: Buffer } | null = null;
function loadFonts() {
  fonts ??= {
    regular: readFileSync(path.join(FONT_DIR, "NotoSans-Regular.ttf")),
    semibold: readFileSync(path.join(FONT_DIR, "NotoSans-SemiBold.ttf")),
    display: readFileSync(path.join(FONT_DIR, "BodoniModa-Medium.ttf")),
  };
  return fonts;
}

const C = { ink: "#231c20", soft: "#5b5157", muted: "#8a8086", line: "#e6dfdb", mist: "#f6f4f2", gold: "#c6a36a", goldDeep: "#8c6a35", blush: "#f7e1e1" };
const A4 = { w: 595.28, h: 841.89 };
const M = 42; // page margin
const W = A4.w - M * 2;
const rs = (p: number) => `₹${paise(p)}`;

/** Renders a GST invoice as an A4 PDF. Same data as the web invoice (buildInvoice). */
export function renderInvoicePdf(inv: InvoiceView): Promise<Buffer> {
  const f = loadFonts();
  const doc = new PDFDocument({
    size: "A4",
    margin: M,
    bufferPages: true,
    info: { Title: `${inv.title} ${inv.number ?? inv.orderNumber}`, Author: inv.seller.name, Subject: `Order ${inv.orderNumber}`, Creator: inv.seller.name },
  });
  doc.registerFont("r", f.regular);
  doc.registerFont("b", f.semibold);
  doc.registerFont("d", f.display);

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const text = (s: string, x: number, y: number, o: PDFKit.Mixins.TextOptions & { font?: string; size?: number; color?: string } = {}) => {
    const { font = "r", size = 9, color = C.ink, ...rest } = o;
    doc.font(font).fontSize(size).fillColor(color).text(s, x, y, { lineGap: 1.5, ...rest });
    return doc.y;
  };
  const height = (s: string, width: number, font = "r", size = 9) => doc.font(font).fontSize(size).heightOfString(s, { width, lineGap: 1.5 });
  const rule = (y: number, color = C.line, x1 = M, x2 = M + W) => doc.moveTo(x1, y).lineTo(x2, y).lineWidth(0.7).strokeColor(color).stroke();

  // ── Accent band ─────────────────────────────────────────────
  const band = doc.linearGradient(0, 0, A4.w, 0);
  band.stop(0, C.gold).stop(0.55, "#e6cf9f").stop(1, C.blush);
  doc.rect(0, 0, A4.w, 6).fill(band);

  // ── Header: seller (left), title + numbers (right) ──────────
  let y = M;
  const leftW = 290;
  y = text(inv.seller.name, M, y, { font: "d", size: 22, width: leftW });
  if (inv.seller.legalName && inv.seller.legalName !== inv.seller.name) y = text(inv.seller.legalName, M, y, { color: C.soft, width: leftW });
  y = text(inv.seller.address, M, y + 4, { color: C.soft, width: leftW });
  y = text(`Phone: ${inv.seller.phone}`, M, y, { color: C.soft, width: leftW });
  y = text(`Email: ${inv.seller.email}`, M, y, { color: C.soft, width: leftW });
  if (inv.seller.website) y = text(`Web: ${inv.seller.website}`, M, y, { color: C.soft, width: leftW });
  if (inv.seller.gstin) y = text(`GSTIN: ${inv.seller.gstin}`, M, y + 2, { font: "b", width: leftW });
  const leftBottom = y;

  const rx = M + W - 200;
  let ry = text(inv.title, rx, M - 2, { font: "d", size: 24, width: 200, align: "right" });
  const meta: [string, string][] = [
    ["Invoice no.", inv.number ?? "Not issued yet"],
    ["Invoice date", formatDate(inv.date)],
    ["Order no.", inv.orderNumber],
    ["Order date", formatDate(inv.orderDate)],
  ];
  ry += 6;
  for (const [k, v] of meta) {
    text(k, rx, ry, { color: C.muted, width: 80 });
    text(v, rx + 80, ry, { font: k === "Invoice no." ? "b" : "r", width: 120, align: "right" });
    ry += 14;
  }
  y = Math.max(leftBottom, ry) + 14;
  rule(y);
  y += 14;

  // ── Bill to / Ship to / Payment ─────────────────────────────
  const colW = (W - 24) / 3;
  const block = (x: number, title: string, lines: string[], bold?: string) => {
    let by = text(title, x, y, { font: "b", size: 8, color: C.goldDeep, width: colW, characterSpacing: 0.6 });
    by += 3;
    for (const l of lines) by = text(l, x, by, { color: C.soft, width: colW });
    if (bold) by = text(bold, x, by + 2, { font: "b", width: colW });
    return by;
  };
  const b1 = block(M, "BILL TO", [...(inv.bill.business ? [inv.bill.business] : []), inv.bill.name, inv.bill.address, inv.bill.cityLine, `+91 ${inv.bill.phone}`], inv.bill.gstin ? `GSTIN: ${inv.bill.gstin}` : undefined);
  const b2 = block(M + colW + 12, "SHIP TO", [inv.ship.name, inv.ship.address, inv.ship.cityLine, `+91 ${inv.ship.phone}`]);
  const b3 = block(M + (colW + 12) * 2, "PAYMENT", [inv.payment.method, `Status: ${inv.payment.status}`, `Place of supply: ${inv.placeOfSupply}`]);
  y = Math.max(b1, b2, b3) + 16;

  // ── Items table ─────────────────────────────────────────────
  const cols = [
    { k: "#", w: 26, a: "left" as const },
    { k: "Item", w: 181, a: "left" as const },
    { k: "HSN", w: 46, a: "left" as const },
    { k: "Qty", w: 30, a: "right" as const },
    { k: "Taxable value", w: 78, a: "right" as const },
    { k: "GST", w: 70, a: "right" as const },
    { k: "Amount", w: W - 26 - 181 - 46 - 30 - 78 - 70, a: "right" as const },
  ];
  const pad = 6;
  const header = () => {
    doc.roundedRect(M, y, W, 22, 6).fill(C.mist);
    let x = M;
    for (const c of cols) {
      text(c.k, x + pad, y + 6.5, { font: "b", size: 8, color: C.soft, width: c.w - pad * 2, align: c.a });
      x += c.w;
    }
    y += 26;
  };
  const bottomLimit = A4.h - M - 40;
  const row = (cells: { main: string; sub?: string; bold?: boolean }[]) => {
    const h = Math.max(...cells.map((c, i) => height(c.main, cols[i].w - pad * 2, c.bold ? "b" : "r") + (c.sub ? height(c.sub, cols[i].w - pad * 2, "r", 7.5) : 0))) + 10;
    if (y + h > bottomLimit) {
      doc.addPage();
      y = M;
      header();
    }
    let x = M;
    cells.forEach((c, i) => {
      const cy = text(c.main, x + pad, y + 5, { font: c.bold ? "b" : "r", width: cols[i].w - pad * 2, align: cols[i].a });
      if (c.sub) text(c.sub, x + pad, cy, { size: 7.5, color: C.muted, width: cols[i].w - pad * 2, align: cols[i].a });
      x += cols[i].w;
    });
    y += h;
    rule(y);
  };
  header();
  inv.lines.forEach((l, i) =>
    row([
      { main: String(i + 1) },
      { main: l.name, sub: `${l.sku} · ${formatINR(l.unitPrice)} each` },
      { main: l.hsn || "—" },
      { main: String(l.qty) },
      { main: rs(l.taxable) },
      { main: rs(l.gst), sub: `${l.rate}%` },
      { main: formatINR(l.amount), bold: true },
    ]),
  );
  if (inv.charges) {
    row([
      { main: String(inv.lines.length + 1) },
      { main: inv.charges.label },
      { main: "—" },
      { main: "1" },
      { main: rs(inv.charges.taxable) },
      { main: rs(inv.charges.gst), sub: `${inv.charges.rate}%` },
      { main: formatINR(inv.charges.amount), bold: true },
    ]);
  }

  // ── GST summary (left) + totals (right) ─────────────────────
  const summaryRows = inv.summary.length + 2;
  const needed = Math.max(summaryRows * 15 + 40, 150) + 70;
  if (y + needed > bottomLimit) {
    doc.addPage();
    y = M;
  }
  y += 14;
  const top = y;
  const sw = 280;
  text("GST summary", M, y, { font: "b", size: 9 });
  y += 16;
  const sCols = inv.inter ? ["Rate", "Taxable", "IGST"] : ["Rate", "Taxable", "CGST", "SGST"];
  const sw1 = sw / sCols.length;
  sCols.forEach((h, i) => text(h, M + i * sw1, y, { size: 8, color: C.muted, width: sw1 - 4, align: i ? "right" : "left" }));
  y += 13;
  rule(y, C.line, M, M + sw);
  for (const r of inv.summary) {
    y += 4;
    const vals = inv.inter ? [`${r.rate}%`, rs(r.taxable), rs(r.igst)] : [`${r.rate}%`, rs(r.taxable), rs(r.cgst), rs(r.sgst)];
    vals.forEach((v, i) => text(v, M + i * sw1, y, { size: 8.5, width: sw1 - 4, align: i ? "right" : "left" }));
    y += 13;
  }
  y = text(`${inv.supplyNote} Discounts reduce the taxable value.`, M, y + 6, { size: 7.5, color: C.muted, width: sw });
  const leftEnd = y;

  const tx = M + W - 210;
  let ty = top;
  const tline = (k: string, v: string, o: { strong?: boolean; small?: boolean } = {}) => {
    const size = o.strong ? 12 : o.small ? 8 : 9;
    text(k, tx, ty, { font: o.strong ? "b" : "r", size, color: o.small ? C.soft : C.ink, width: 120 });
    text(v, tx + 110, ty, { font: o.strong ? "b" : "r", size, color: o.small ? C.soft : C.ink, width: 100, align: "right" });
    ty += o.strong ? 20 : 14;
  };
  tline("Subtotal", formatINR(inv.totals.subtotal));
  if (inv.totals.discount > 0) tline(`Discount (${inv.totals.coupon})`, `−${formatINR(inv.totals.discount)}`);
  tline("Shipping", formatINR(inv.totals.shipping));
  if (inv.totals.cod > 0) tline("COD fee", formatINR(inv.totals.cod));
  ty += 2;
  doc.roundedRect(tx - 8, ty - 4, 226, 26, 8).fill(C.blush);
  tline("Total", formatINR(inv.totals.total), { strong: true });
  ty += 4;
  tline("Taxable value", rs(inv.totals.taxable), { small: true });
  tline("GST included", rs(inv.totals.gst), { small: true });
  y = Math.max(leftEnd, ty) + 14;

  // ── Amount in words + signatory ─────────────────────────────
  rule(y);
  y += 10;
  const wordsTop = y;
  text("Amount in words", M, wordsTop, { size: 7.5, color: C.muted });
  const wordsEnd = text(inv.inWords, M, wordsTop + 11, { font: "b", size: 9.5, width: W - 200 });
  const sx = M + W - 170;
  text(`For ${inv.seller.name}`, sx, wordsTop, { size: 8.5, color: C.soft, width: 170, align: "right" });
  doc.moveTo(sx + 20, wordsTop + 44).lineTo(M + W, wordsTop + 44).lineWidth(0.7).strokeColor(C.line).stroke();
  text("Authorised signatory", sx, wordsTop + 48, { size: 7.5, color: C.muted, width: 170, align: "right" });
  y = Math.max(wordsEnd, wordsTop + 60);

  // ── Footer on every page ────────────────────────────────────
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // The footer sits inside the bottom margin; lift the margin so pdfkit doesn't start a new page.
    doc.page.margins.bottom = 0;
    const fy = A4.h - M + 6;
    doc.moveTo(M, fy - 8).lineTo(M + W, fy - 8).lineWidth(0.5).strokeColor(C.line).stroke();
    text(`All prices include GST. Thank you for shopping with ${inv.seller.name}.`, M, fy, { size: 7.5, color: C.muted, width: W - 80, lineBreak: false });
    text(`Page ${i - range.start + 1} of ${range.count}`, M + W - 80, fy, { size: 7.5, color: C.muted, width: 80, align: "right", lineBreak: false });
  }
  doc.end();
  return done;
}
