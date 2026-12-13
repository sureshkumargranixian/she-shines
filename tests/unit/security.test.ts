import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyPaymentSignature, verifyWebhookSignature } from "../../src/lib/payments/razorpay";
import { sniffImage } from "../../src/lib/storage";
import { cleanHtml, plainText } from "../../src/lib/sanitize";
import { safeHref, normalizePhone, slugify, discountPercent } from "../../src/lib/utils";
import { isDevOtpMode } from "../../src/lib/env";
import { devOtpFor } from "../../src/lib/auth/otp";
import { csvSafe } from "../../src/lib/admin/csv";
import { can } from "../../src/lib/admin/permissions";
import { ProductInput } from "../../src/lib/admin/products";

test("Razorpay checkout signature: valid passes, tampered fails", () => {
  const secret = "test_secret";
  const sig = createHmac("sha256", secret).update("order_1|pay_1").digest("hex");
  assert.equal(verifyPaymentSignature("order_1", "pay_1", sig, secret), true);
  assert.equal(verifyPaymentSignature("order_1", "pay_2", sig, secret), false);
  assert.equal(verifyPaymentSignature("order_1", "pay_1", sig, ""), false);
  assert.equal(verifyPaymentSignature("order_1", "pay_1", "", secret), false);
});

test("Razorpay webhook signature covers the raw body", () => {
  const body = JSON.stringify({ event: "payment.captured" });
  const sig = createHmac("sha256", "wh").update(body).digest("hex");
  assert.equal(verifyWebhookSignature(body, sig, "wh"), true);
  assert.equal(verifyWebhookSignature(body + " ", sig, "wh"), false);
});

test("development OTP mode is off in production, even if requested", () => {
  const prev = { ...process.env };
  process.env.AUTH_DEV_OTP = "true";
  process.env.APP_ENV = "development";
  assert.equal(isDevOtpMode(), true);
  process.env.APP_ENV = "production";
  assert.equal(isDevOtpMode(), false);
  process.env.AUTH_DEV_OTP = "false";
  process.env.APP_ENV = "development";
  assert.equal(isDevOtpMode(), false);
  process.env.AUTH_DEV_OTP = prev.AUTH_DEV_OTP;
  process.env.APP_ENV = prev.APP_ENV;
  assert.equal(devOtpFor("9876543210"), "43210");
});

test("image sniffing trusts bytes, not file names", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const html = Buffer.from("<html><script>alert(1)</script></html>");
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
  assert.equal(sniffImage(png), "png");
  assert.equal(sniffImage(jpg), "jpeg");
  assert.equal(sniffImage(html), null);
  assert.equal(sniffImage(svg), null);
});

test("rich text is sanitised (scripts, handlers and javascript: links removed)", () => {
  const out = cleanHtml('<p onclick="x()">Hi<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a><a href="https://ok.in">ok</a></p>');
  assert.doesNotMatch(out, /script|onclick|onerror|javascript:|<img/i);
  assert.match(out, /href="https:\/\/ok.in"/);
  assert.match(out, /rel="noopener noreferrer"/);
  assert.equal(plainText("<b>Hello</b>  <i>there</i>"), "Hello there");
});

test("safeHref blocks javascript: and protocol-relative links", () => {
  assert.equal(safeHref("javascript:alert(1)"), "#");
  assert.equal(safeHref("//evil.com"), "#");
  assert.equal(safeHref("/c/bags"), "/c/bags");
  assert.equal(safeHref("https://instagram.com/x"), "https://instagram.com/x");
});

test("Indian mobile numbers are normalised", () => {
  assert.equal(normalizePhone("+91 98765 43210"), "9876543210");
  assert.equal(normalizePhone("09876543210"), "9876543210");
  assert.equal(normalizePhone("1234567890"), null);
  assert.equal(normalizePhone("98765"), null);
});

test("CSV export neutralises spreadsheet formulas", () => {
  assert.equal(csvSafe("=HYPERLINK(\"x\")"), "'=HYPERLINK(\"x\")");
  assert.equal(csvSafe("+1"), "'+1");
  assert.equal(csvSafe("Earrings"), "Earrings");
  assert.equal(csvSafe(42), 42);
});

test("role permissions", () => {
  assert.equal(can("SUPER_ADMIN", "users"), true);
  assert.equal(can("MANAGER", "users"), false);
  assert.equal(can("EDITOR", "orders"), false);
  assert.equal(can("EDITOR", "catalog"), true);
  assert.equal(can("SUPPORT", "catalog"), false);
  assert.equal(can("SUPPORT", "orders"), true);
  assert.equal(can(undefined, "dashboard"), false);
});

test("product validation: price above MRP and too many images are rejected", () => {
  const base = { name: "Test Studs", sku: "T-1", categoryId: "c", mrp: 500, price: 400 };
  assert.equal(ProductInput.safeParse(base).success, true);
  assert.equal(ProductInput.safeParse({ ...base, price: 600 }).success, false);
  const imgs = Array.from({ length: 6 }, (_, i) => ({ url: `/media/p/${i}.webp` }));
  assert.equal(ProductInput.safeParse({ ...base, images: imgs }).success, false);
  assert.equal(ProductInput.safeParse({ ...base, images: [{ url: "javascript:alert(1)" }] }).success, false);
});

test("slugs and discount maths", () => {
  assert.equal(slugify("Makeup & Beauty"), "makeup-and-beauty");
  assert.equal(slugify("  Jhumkas — Temple!! "), "jhumkas-temple");
  assert.equal(discountPercent(1499, 799), 47);
  assert.equal(discountPercent(500, 600), 0);
});
