import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTotals, evaluateCoupon, type CouponLike, type PricedLine } from "../../src/lib/pricing";

const shipping = { flatFee: 49, freeShippingThreshold: 499, codFee: 29, expressFee: 99 };
const line = (o: Partial<PricedLine> = {}): PricedLine => ({ productId: "p1", categoryIds: ["c1"], price: 349, mrp: 699, quantity: 1, ...o });
const coupon = (o: Partial<CouponLike> = {}): CouponLike => ({
  code: "SHINE10", type: "PERCENT", value: 10, minOrder: 299, maxDiscount: 200, scope: "all", categoryIds: [], productIds: [], startsAt: null, endsAt: null, active: true, ...o,
});

test("subtotal, MRP savings and flat delivery fee below threshold", () => {
  const t = computeTotals({ lines: [line()], shipping });
  assert.equal(t.subtotal, 349);
  assert.equal(t.mrpTotal, 699);
  assert.equal(t.productSavings, 350);
  assert.equal(t.shippingFee, 49);
  assert.equal(t.total, 398);
  assert.equal(t.freeShippingRemaining, 150);
});

test("free delivery at or above the threshold (based on subtotal before coupon)", () => {
  const t = computeTotals({ lines: [line({ quantity: 2 })], shipping, coupon: coupon() });
  assert.equal(t.subtotal, 698);
  assert.equal(t.couponDiscount, 69); // floor(10%)
  assert.equal(t.shippingFee, 0);
  assert.equal(t.total, 629);
});

test("COD fee and express fee are added", () => {
  const t = computeTotals({ lines: [line({ quantity: 2 })], shipping, coupon: coupon(), method: "express", paymentMethod: "COD" });
  assert.equal(t.shippingFee, 99);
  assert.equal(t.codFee, 29);
  assert.equal(t.total, 698 - 69 + 99 + 29);
});

test("percentage coupon is capped by max discount", () => {
  const r = evaluateCoupon([line({ price: 5000, mrp: 6000 })], coupon());
  assert.equal(r.discount, 200);
});

test("fixed coupon never exceeds the eligible amount", () => {
  const r = evaluateCoupon([line({ price: 80, mrp: 100 })], coupon({ type: "FIXED", value: 100, minOrder: 0 }));
  assert.equal(r.discount, 80);
});

test("minimum order is enforced with a helpful message", () => {
  const r = evaluateCoupon([line({ price: 199 })], coupon());
  assert.equal(r.discount, 0);
  assert.match(r.error!, /₹100 more/);
});

test("expired and future coupons are rejected", () => {
  const now = new Date("2026-06-01");
  assert.match(evaluateCoupon([line()], coupon({ endsAt: new Date("2026-05-01") }), now).error!, /expired/);
  assert.match(evaluateCoupon([line()], coupon({ startsAt: new Date("2026-07-01") }), now).error!, /not active yet/);
});

test("category-scoped coupon only discounts matching items", () => {
  const lines = [line({ productId: "a", categoryIds: ["jewellery", "earrings"], price: 400 }), line({ productId: "b", categoryIds: ["bags"], price: 600 })];
  const r = evaluateCoupon(lines, coupon({ scope: "category", categoryIds: ["jewellery"], value: 20, maxDiscount: null }));
  assert.equal(r.discount, 80);
});

test("product-scoped coupon with no eligible items is rejected", () => {
  const r = evaluateCoupon([line()], coupon({ scope: "product", productIds: ["other"] }));
  assert.match(r.error!, /eligible/);
});

test("free-shipping coupon removes the delivery fee", () => {
  const t = computeTotals({ lines: [line()], shipping, coupon: coupon({ type: "FREE_SHIPPING", value: 0 }) });
  assert.equal(t.shippingFee, 0);
  assert.equal(t.total, 349);
});

test("invalid coupon does not change totals and reports an error", () => {
  const t = computeTotals({ lines: [line()], shipping, coupon: coupon({ active: false }) });
  assert.equal(t.couponDiscount, 0);
  assert.equal(t.couponCode, null);
  assert.ok(t.couponError);
});

test("empty cart costs nothing", () => {
  const t = computeTotals({ lines: [], shipping, paymentMethod: "COD", method: "express" });
  assert.equal(t.total, 0);
});

// ───────────── GST ─────────────
import { baseFromInclusive, inclusiveFromBase, orderGst, splitInclusive } from "../../src/lib/pricing";

test("GST: splits an inclusive price into taxable value and GST", () => {
  const s = splitInclusive(1180, 18);
  assert.equal(s.taxable, 1000);
  assert.equal(s.gst, 180);
  const j = splitInclusive(309, 3);
  assert.equal(j.taxable + j.gst, 309);
  assert.equal(j.taxable, 300);
});

test("GST: price typed before GST becomes a whole-rupee customer price", () => {
  assert.equal(inclusiveFromBase(299, 18), 353);
  assert.equal(inclusiveFromBase(1000, 3), 1030);
  assert.equal(baseFromInclusive(1180, 18), 1000);
});

test("GST: order discount lowers taxable value proportionally and totals reconcile to the paisa", () => {
  const r = orderGst([{ total: 1180, rate: 18 }, { total: 1030, rate: 3 }], 221, 49, 18);
  const itemsPaise = r.lines.reduce((s, l) => s + l.taxablePaise + l.gstPaise, 0);
  assert.equal(itemsPaise, (1180 + 1030 - 221) * 100);
  assert.equal(r.taxablePaise + r.gstPaise, (1180 + 1030 - 221 + 49) * 100);
  // the 18% line carries more GST than the 3% line
  assert.ok(r.lines[0].gstPaise > r.lines[1].gstPaise);
});

test("GST: zero-rated items and no charges", () => {
  const r = orderGst([{ total: 500, rate: 0 }], 0, 0, 18);
  assert.equal(r.gstPaise, 0);
  assert.equal(r.taxablePaise, 50000);
});
