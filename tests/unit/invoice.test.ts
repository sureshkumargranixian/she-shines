import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvoiceSeries, formatInvoiceNumber, fyLabel, fyStartYear, invoiceFileName, seriesKey } from "../../src/lib/invoice-number";
import { numberToWordsIN, rupeesInWords } from "../../src/lib/invoice-data";

const S = { prefix: "SS", fyFormat: "short" as const, separator: "/" as const, padding: 5 };

test("Invoice: financial year flips at midnight IST on 1 April", () => {
  assert.equal(fyStartYear(new Date("2027-03-31T18:29:00Z")), 2026); // 31 Mar, 23:59 IST
  assert.equal(fyStartYear(new Date("2027-03-31T18:31:00Z")), 2027); // 1 Apr, 00:01 IST
  assert.equal(fyLabel(new Date("2026-12-14T10:00:00Z"), "short"), "26-27");
  assert.equal(fyLabel(new Date("2026-12-14T10:00:00Z"), "long"), "2026-27");
  assert.equal(fyLabel(new Date("2099-12-14T10:00:00Z"), "short"), "99-00");
});

test("Invoice: number format, series key and GST length limit", () => {
  const d = new Date("2026-12-14T10:00:00Z");
  assert.equal(formatInvoiceNumber(S, d, 1), "SS/26-27/00001");
  assert.equal(formatInvoiceNumber({ ...S, fyFormat: "none", separator: "-" }, d, 42), "SS-00042");
  assert.equal(formatInvoiceNumber({ ...S, prefix: "" }, d, 7), "26-27/00007");
  assert.equal(seriesKey(S, d), "SS|26-27");
  assert.notEqual(seriesKey(S, d), seriesKey(S, new Date("2027-04-02T10:00:00Z")));
  assert.equal(seriesKey({ ...S, separator: "-", padding: 6 }, d), "SS|26-27"); // style changes keep counting
  assert.equal(checkInvoiceSeries(S), "");
  assert.match(checkInvoiceSeries({ ...S, prefix: "SHESHN", fyFormat: "long" }), /Too long/);
  assert.match(checkInvoiceSeries({ ...S, prefix: "ss" }), /Prefix/);
  assert.match(checkInvoiceSeries({ ...S, padding: 2 }), /Digits/);
  assert.equal(invoiceFileName("SS/26-27/00001"), "Invoice-SS-26-27-00001.pdf");
});

test("Invoice: amount in words, Indian system", () => {
  assert.equal(numberToWordsIN(2027), "Two Thousand Twenty-Seven");
  assert.equal(numberToWordsIN(150000), "One Lakh Fifty Thousand");
  assert.equal(numberToWordsIN(12345678), "One Crore Twenty-Three Lakh Forty-Five Thousand Six Hundred Seventy-Eight");
  assert.equal(numberToWordsIN(100), "One Hundred");
  assert.equal(rupeesInWords(57850), "Rupees Five Hundred Seventy-Eight and Fifty Paise Only");
  assert.equal(rupeesInWords(29900), "Rupees Two Hundred Ninety-Nine Only");
});
