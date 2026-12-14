// End-to-end journeys for SHE SHINES (Playwright, Chromium).
// Usage: start the app (npm run dev or npm start), then: npm run test:e2e
// Env: BASE_URL (default http://localhost:3000), SHOTS=dir to save screenshots.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
// A synthetic Tamil Nadu GSTIN with a correct check digit (test data only).
const TN_GSTIN = (() => {
  const C = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ", b = "33AAAAA0000A1Z";
  let sum = 0;
  for (let i = 0; i < 14; i++) { const v = C.indexOf(b[i]) * (i % 2 ? 2 : 1); sum += Math.floor(v / 36) + (v % 36); }
  return b + C[(36 - (sum % 36)) % 36];
})();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const results = [];
let browser;
let ownerState; // admin session reused so the login rate limit (10 / 15 min per IP) is not exhausted

async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t });
    console.log(`  ✔ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t, error: String(e?.message || e).split("\n")[0] });
    console.log(`  ✘ ${name}\n      ${String(e?.message || e).split("\n").slice(0, 3).join("\n      ")}`);
  }
}

function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false, caret: "initial" });
}

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  return errors;
}

async function newContext(opts = {}) {
  return browser.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE }, ...opts });
}

// Random phone so repeated runs create fresh customers; dev OTP = last 5 digits.
const phone = "9" + String(Math.floor(100000000 + Math.random() * 899999999));
const otp = phone.slice(-5);
const stamp = Date.now().toString(36).toUpperCase();

async function customerJourney() {
  console.log("\nCustomer journey (mobile 390×844)");
  const ctx = await newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  let productUrl = "";
  let orderNumber = "";

  await step("Home page renders sections from the database", async () => {
    await page.goto("/");
    await page.getByRole("link", { name: /SHE SHINES/i }).first().waitFor();
    const cats = await page.locator('a[href^="/c/"]').count();
    expect(cats >= 7, `expected ≥7 category links, got ${cats}`);
    const cards = await page.locator('a[href^="/p/"]').count();
    expect(cards >= 4, `expected product cards, got ${cards}`);
    await shot(page, "m-home");
  });

  await step("Search suggests products by name", async () => {
    const input = page.getByPlaceholder(/What are you looking for/i).locator("visible=true").first();
    await input.click();
    await input.fill("jhumka");
    await page.locator('a[href^="/p/"]').filter({ hasText: /jhumka/i }).first().waitFor({ timeout: 8000 });
    await input.press("Enter");
    await page.waitForURL(/\/search\?q=jhumka/);
    const n = await page.locator('main a[href^="/p/"]').count();
    expect(n > 0, "search results page has no products");
  });

  await step("Search with no results offers help", async () => {
    await page.goto("/search?q=zzqxnotathing");
    await page.getByText(/couldn.t find|no results|no products/i).first().waitFor();
  });

  await step("Category listing: filter + sort by price", async () => {
    await page.goto("/c/imitation-jewellery?sort=price-asc");
    await page.locator('main a[href^="/p/"]').first().waitFor();
    const prices = await page.locator("[data-price]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-price"))));
    if (prices.length > 1) {
      const sorted = [...prices].sort((a, b) => a - b);
      expect(JSON.stringify(prices) === JSON.stringify(sorted), `prices not ascending: ${prices.join(",")}`);
    }
    await page.goto("/c/imitation-jewellery?max=299");
    const filtered = await page.locator("[data-price]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-price"))));
    expect(filtered.every((p) => p <= 299), `filter leak: ${filtered.join(",")}`);
    await shot(page, "m-category");
  });

  await step("Product page shows price, SKU and delivery check", async () => {
    await page.goto("/c/bags");
    const first = page.locator('main a[href^="/p/"]').first();
    productUrl = await first.getAttribute("href");
    await page.goto(productUrl);
    await page.getByTestId("add-to-cart").waitFor();
    await page.getByText(/Code:|SKU/).first().waitFor();
    await page.getByLabel("PIN code").fill("600040");
    await page.getByRole("button", { name: /^check$/i }).click();
    await page.getByText(/deliver|arrives|days/i).first().waitFor();
    await shot(page, "m-product");
  });

  await step("Genuine urgency: offer countdown and low-stock notes come from real data", async () => {
    await page.goto("/");
    // Seeded timed offers show a live countdown on cards; low-stock items show the real count.
    await page.getByText(/Ends in /).first().waitFor({ timeout: 8000 });
    await page.getByText(/Only \d+ left/).first().waitFor({ timeout: 8000 });
    const card = page.locator("article", { has: page.getByText(/Ends in /) }).first();
    const href = await card.locator("a[href^='/p/']").first().getAttribute("href");
    await page.goto(href);
    await page.getByText(/Price goes to/).first().waitFor({ timeout: 8000 });
    await page.getByText(/Inclusive of all taxes/).first().waitFor();
    await shot(page, "m-offer-pdp");
  });

  await step("Wishlist: save as guest and see it on wishlist page", async () => {
    const heart = page.getByRole("button", { name: /to wishlist/i }).locator("visible=true").first();
    await heart.click();
    await page.getByRole("link", { name: /Wishlist, 1 item/i }).locator("visible=true").first().waitFor({ timeout: 8000 });
    await page.goto("/wishlist");
    await page.getByRole("button", { name: /Move to bag/i }).first().waitFor();
  });

  await step("Add to bag updates the header count", async () => {
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await page.getByTestId("add-to-cart").click();
    await page.getByRole("link", { name: /(Shopping bag|Bag), 2 items/i }).locator("visible=true").first().waitFor({ timeout: 8000 });
  });

  await step("Cart persists across reload; coupon SHINE10 applies", async () => {
    await page.goto("/cart");
    await page.getByText("Order summary").first().waitFor();
    await page.reload();
    await page.getByText("Order summary").first().waitFor();
    await page.locator("#coupon").fill("SHINE10");
    await page.getByRole("button", { name: "Apply" }).click();
    await page.getByText(/Coupon \(SHINE10\)/).first().waitFor({ timeout: 8000 });
    await shot(page, "m-cart");
  });

  await step("Checkout requires login (dev OTP = last 5 digits)", async () => {
    await page.goto("/checkout");
    await page.waitForURL(/\/login/);
    await page.locator("#phone").fill(phone);
    await page.getByRole("button", { name: /Send code/i }).click();
    // Typing the last digit verifies automatically, and checkout skips the name step.
    await page.locator("#otp").fill(otp);
    await page.waitForURL((u) => u.pathname === "/checkout", { timeout: 15000 });
  });

  await step("Guest wishlist merged into account after login", async () => {
    await page.goto("/wishlist");
    await page.getByRole("button", { name: /Move to bag/i }).first().waitFor({ timeout: 8000 });
    expect(!(await page.getByText(/Saved on this device/).count()), "wishlist still device-only after login");
    await page.getByRole("link", { name: /Wishlist, 1 item/i }).locator("visible=true").first().waitFor();
  });

  await step("One-page checkout: address → pay in one tap → confirmation", async () => {
    await page.goto("/checkout");
    const pin = page.locator("#ad-pincode");
    await pin.waitFor({ timeout: 8000 });
    const fields = { pincode: "600040", phone, fullName: "Test Shopper", house: "12B", street: "2nd Avenue", area: "Anna Nagar", city: "Chennai", district: "Chennai" };
    for (const [k, v] of Object.entries(fields)) {
      const f = page.locator(`#ad-${k}`);
      if (await f.count()) await f.fill(v);
    }
    const state = page.locator("#ad-state");
    if ((await state.evaluate((e) => e.tagName)) === "SELECT") await state.selectOption("Tamil Nadu");
    else await state.fill("Tamil Nadu");
    // Validation: a bad PIN shows an inline message as soon as the field is left, and blocks the order.
    await pin.fill("060004");
    await page.locator("#ad-phone").focus();
    await page.getByText("PIN codes don't start with 0").first().waitFor();
    await page.getByTestId("place-order").click();
    await page.getByText("Please check the highlighted details.").first().waitFor();
    await pin.fill("600040");
    // Business invoice: GSTIN from another state is refused, a Tamil Nadu GSTIN is accepted.
    await page.getByRole("button", { name: /Add GST number/ }).click();
    await page.locator("#bl-gstin").fill("27AAPFU0939F1ZV");
    await page.locator("#bl-business").focus();
    await page.getByText(/registered in Maharashtra, not Tamil Nadu/).first().waitFor();
    await page.locator("#bl-gstin").fill(TN_GSTIN);
    await page.locator("#bl-business").fill("Glow Traders");
    expect(!(await page.getByText(/registered in Maharashtra/).count()), "valid GSTIN still flagged");
    // No extra "continue" steps: delivery and payment are on the same page, with a sensible default picked.
    await page.getByText("Cash on Delivery", { exact: true }).first().waitFor();
    expect(await page.locator('input[name="ship"]').first().isChecked(), "standard delivery should be preselected");
    // Without Razorpay keys, online methods are disabled in the UI and refused by the API (no fake success).
    expect(await page.locator('input[name="pay"]').first().isDisabled(), "UPI option should be disabled without gateway keys");
    expect(await page.locator('input[name="pay"]:checked').count() === 1, "a payment method should be preselected");
    const r = await page.request.post("/api/checkout", { data: { name: "Test Shopper", method: "standard", paymentMethod: "UPI", address: { fullName: "Test Shopper", phone, house: "12B", street: "2nd Avenue", area: "Anna Nagar", city: "Chennai", district: "Chennai", state: "Tamil Nadu", pincode: "600040" } } });
    const j = await r.json();
    expect(r.status() === 400 && /isn't available/.test(j.error), `online checkout should be refused, got ${r.status()} ${JSON.stringify(j)}`);
    await page.getByText("Cash on Delivery", { exact: true }).click();
    await shot(page, "m-checkout");
    await page.getByTestId("place-order").click();
    await page.waitForURL(/\/order\//, { timeout: 15000 });
    orderNumber = decodeURIComponent(page.url().split("/order/")[1].split("?")[0]);
    await page.getByText(orderNumber).first().waitFor();
    await shot(page, "m-confirmation");
  });


  await step("Order appears in My Orders with invoice", async () => {
    await page.goto("/account/orders");
    await page.getByText(orderNumber).first().waitFor();
    const inv = await page.request.get(`/account/orders/${orderNumber}/invoice`);
    expect(inv.ok(), `invoice ${inv.status()}`);
    const html = await inv.text();
    expect(/Taxable value/.test(html) && /SGST|IGST/.test(html), "invoice should show the GST breakdown");
    expect(html.includes(TN_GSTIN) && html.includes("Glow Traders") && html.includes("Bill to") && html.includes("Ship to"), "invoice should bill the business with its GSTIN");
    const num = html.match(/data-testid="invoice-number"[^>]*>([^<]+)</)?.[1] || "";
    expect(/^SS\/\d{2}-\d{2}\/\d{5}$/.test(num), `invoice number should look like SS/26-27/00001, got "${num}"`);
    // PDF download from the order page: a real PDF named after the invoice number.
    await page.goto(`/account/orders/${orderNumber}`);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("order-invoice-pdf").click()]);
    expect(download.suggestedFilename() === `Invoice-${num.replace(/\//g, "-")}.pdf`, `pdf name ${download.suggestedFilename()}`);
    const pdf = await page.request.get(`/api/account/orders/${orderNumber}/invoice`);
    const bytes = Buffer.from(await pdf.body());
    expect(pdf.ok() && pdf.headers()["content-type"] === "application/pdf" && bytes.subarray(0, 5).toString() === "%PDF-" && bytes.length > 5000, `pdf ${pdf.status()} ${bytes.length} bytes`);
  });

  await step("Customer can cancel a pending order", async () => {
    await page.goto(`/account/orders/${orderNumber}`);
    await page.getByRole("button", { name: "Cancel order" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#oa-reason").selectOption("Ordered by mistake");
    await dialog.getByRole("button", { name: "Cancel order" }).click();
    await page.getByText("Order cancelled").first().waitFor({ timeout: 8000 });
    await page.getByText(/Cancelled/).first().waitFor({ timeout: 8000 });
  });

  await step("No uncaught console errors during the journey", async () => {
    expect(errors.length === 0, errors.slice(0, 3).join(" | "));
  });

  await ctx.close();
  return orderNumber;
}

async function adminLogin(ctx, email, password) {
  const r = await ctx.request.post("/api/admin/auth/login", { data: { email, password } });
  expect(r.ok(), `admin login ${email} → ${r.status()}`);
}

async function adminJourney() {
  console.log("\nAdmin journey (desktop 1440×900)");
  const ctx = await newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  const catName = `E2E Hair Accessories ${stamp}`;
  const sku = `E2E-${stamp}`;
  let catId = "";
  let productId = "";

  await step("Admin login form", async () => {
    await page.goto("/admin");
    await page.waitForURL(/\/admin\/login/);
    await page.getByLabel(/email/i).fill("owner@sheshines.in");
    await page.getByLabel(/password/i).fill("SheShines@2026");
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await page.waitForURL(/\/admin\/?$/);
    await page.getByText(/revenue/i).first().waitFor();
    ownerState = await ctx.storageState();
    await shot(page, "a-dashboard");
  });

  await step("Wrong password is rejected", async () => {
    const c2 = await newContext();
    const r = await c2.request.post("/api/admin/auth/login", { data: { email: "owner@sheshines.in", password: "nope-nope-nope" } });
    expect(r.status() === 401 || r.status() === 400, `got ${r.status()}`);
    await c2.close();
  });

  await step("Create a category", async () => {
    const r = await page.request.post("/api/admin/r/categories", { data: { name: catName, description: "Clips, bands and scrunchies", active: true, showOnHome: true } });
    const j = await r.json();
    expect(r.ok(), `create category ${r.status()} ${JSON.stringify(j)}`);
    catId = j.row?.id || j.id;
    await page.goto("/admin/r/categories");
    await page.getByText(catName).first().waitFor();
  });

  await step("Add a product with an uploaded image via the form, then publish", async () => {
    await page.goto("/admin/products/new");
    await page.locator("#name").fill(`E2E Pearl Hair Clip ${stamp}`);
    await page.locator("#sku").fill(sku);
    await page.locator("#cat").selectOption(catId);
    await page.locator("#mrp").fill("499");
    await page.locator("#price").fill("349");
    const stock = page.locator("#stock");
    if (await stock.isEditable()) await stock.fill("20");
    // Upload a real JPEG generated with sharp.
    const sharp = require("sharp");
    const img = await sharp({ create: { width: 800, height: 800, channels: 3, background: "#e9d3c0" } }).jpeg().toBuffer();
    const file = path.join(tmpdir(), `e2e-${stamp}.jpg`);
    writeFileSync(file, img);
    await page.locator('input[type="file"]').first().setInputFiles(file);
    await page.locator('img[src*="/media/"]').first().waitFor({ timeout: 15000 });
    await shot(page, "a-product-form");
    await page.getByRole("button", { name: "Save & publish" }).click();
    await page.waitForURL(/\/admin\/products\/(?!new)[a-z0-9]+/i, { timeout: 15000 });
    productId = page.url().split("/admin/products/")[1];
  });

  let slug = "";
  await step("Published product is live on the storefront", async () => {
    const r = await page.request.get(`/api/admin/r/categories/${catId}`);
    expect(r.ok(), "category fetch");
    const search = await page.request.get(`/api/search/suggest?q=${encodeURIComponent(sku)}`);
    const j = await search.json();
    const hit = JSON.stringify(j).match(/"slug":"(e2e-pearl-hair-clip[^"]*)"/);
    expect(hit, `SKU search did not find product: ${JSON.stringify(j).slice(0, 200)}`);
    slug = hit[1];
    const p = await ctx.newPage();
    await p.goto(`/p/${slug}`);
    await p.getByText(`E2E Pearl Hair Clip ${stamp}`).first().waitFor();
    await p.locator("main").getByText("₹349", { exact: true }).locator("visible=true").first().waitFor();
    await p.close();
  });

  await step("Price & GST: inclusive price is split; before-GST price adds GST", async () => {
    await page.goto(`/admin/products/${productId}`);
    await page.locator("#gstRate").selectOption("18");
    await page.locator("#price").fill("1180");
    await page.getByTestId("price-before-gst").getByText("₹1,000.00").waitFor({ timeout: 5000 });
    await page.getByTestId("gst-amount").getByText("₹180.00").waitFor();
    await page.getByRole("radio", { name: "Price before GST" }).click();
    await page.locator("#base").fill("299");
    await page.getByText("₹353").first().waitFor();
    await shot(page, "a-price-gst");
    await page.reload();
  });

  await step("Company & Billing: live validation, server refuses bad data, valid save works", async () => {
    await page.goto("/admin/company");
    await page.locator("#co-name").waitFor();
    const pin = page.locator("#co-pincode");
    const old = await pin.inputValue();
    await pin.fill("12");
    await page.locator("#co-city").focus();
    await page.getByText("PIN code must be 6 digits").first().waitFor();
    await page.locator("#co-gstin").fill("27AAPFU0939F1ZV");
    await page.locator("#co-city").focus();
    await page.getByText(/registered in Maharashtra, not Tamil Nadu/).first().waitFor();
    await page.getByRole("button", { name: "Use Maharashtra" }).waitFor();
    await page.getByRole("button", { name: "Save company details" }).click();
    await page.getByText("Please fix the highlighted fields.").first().waitFor();
    await shot(page, "a-company-errors");
    const bad = await page.request.put("/api/admin/company", { data: { name: "X", addressLine1: "", city: "", district: "", state: "Nowhere", pincode: "1", phone: "1", email: "x", website: "", gstin: "123" } });
    expect(bad.status() === 400, `bad company data should be refused, got ${bad.status()}`);
    await pin.fill(old);
    await page.locator("#co-gstin").fill("");
    await page.getByRole("button", { name: "Save company details" }).click();
    await page.getByText(/Company details saved/).first().waitFor({ timeout: 8000 });
  });

  await step("Invoice numbering: preview, numbers can't go backwards, admin PDF download", async () => {
    await page.goto("/admin/company");
    const preview = page.getByTestId("invoice-next-preview");
    await preview.waitFor();
    expect(/^SS\/\d{2}-\d{2}\/\d{5}$/.test((await preview.textContent()) || ""), "next-number preview");
    const status = await (await page.request.get("/api/admin/invoice-series")).json();
    const back = await page.request.put("/api/admin/invoice-series", { data: { prefix: "SS", fyFormat: "short", separator: "/", padding: 5, nextNumber: Math.max(1, status.last) } });
    expect(back.status() === 400 && /can't go backwards/.test((await back.json()).error), `going backwards should be refused, got ${back.status()}`);
    const tooLong = await page.request.put("/api/admin/invoice-series", { data: { prefix: "SHESHN", fyFormat: "long", separator: "/", padding: 8 } });
    expect(tooLong.status() === 400, "over 16 characters should be refused");
    await page.locator("#inv-prefix").fill("SHESHN");
    await page.getByRole("radio", { name: /^\d{4}-\d{2}$/ }).click();
    await page.locator("#inv-padding").selectOption("8");
    await page.getByText(/Too long/).first().waitFor();
    await page.reload();
    const orders = await (await page.request.get("/api/admin/orders/export")).text();
    expect(/SS\/\d{2}-\d{2}\/\d{5}/.test(orders), "export should include invoice numbers");
    await page.goto("/admin/orders?status=DELIVERED");
    await page.locator("a[href^='/admin/orders/']").first().click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("admin-invoice-pdf").click()]);
    expect(/^Invoice-SS-\d{2}-\d{2}-\d{5}\.pdf$/.test(dl.suggestedFilename()), `admin pdf ${dl.suggestedFilename()}`);
    await shot(page, "a-invoice-series");
  });

  await step("Tax & GST and Urgency settings pages load", async () => {
    for (const g of ["tax", "urgency"]) {
      const r = await page.goto(`/admin/settings/${g}`);
      expect(r.ok(), `${g} settings ${r.status()}`);
    }
    await page.getByText(/Selling fast/i).first().waitFor();
  });

  await step("Edit product price; storefront reflects it", async () => {
    await page.goto(`/admin/products/${productId}`);
    await page.locator("#price").fill("299");
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes(`/api/admin/products/${productId}`) && r.request().method() === "PUT"),
      page.getByRole("button", { name: /^Save$/ }).click(),
    ]);
    expect(resp.ok(), `save ${resp.status()} ${await resp.text()}`);
    const p = await ctx.newPage();
    await p.goto(`/p/${slug}`);
    await p.locator("main").getByText("₹299", { exact: true }).locator("visible=true").first().waitFor();
    await p.close();
  });

  await step("Update stock in Inventory", async () => {
    const r = await page.request.post("/api/admin/inventory", { data: { items: [{ productId, stock: 7 }] } });
    expect(r.ok(), `inventory ${r.status()} ${await r.text()}`);
    const g = await page.request.get(`/api/admin/r/variants?q=${sku}`);
    await page.goto(`/admin/inventory?q=${sku}`);
    await page.getByText(sku).first().waitFor();
    expect(g.status() < 500, "variants list");
  });

  await step("Orders: open, change status, add tracking, print invoice", async () => {
    // Use an open order; repeated runs may have progressed them all, so fall back to a shipped one.
    let link;
    for (const st of ["open", "SHIPPED", "OUT_FOR_DELIVERY"]) {
      await page.goto(`/admin/orders?status=${st}`);
      link = page.locator('main a[href^="/admin/orders/"]').locator("visible=true").first();
      if (await link.count()) break;
    }
    await link.click();
    await page.waitForURL(/\/admin\/orders\/[a-z0-9]+/i);
    const id = page.url().split("/admin/orders/")[1];
    const radios = page.getByRole("radio");
    if (await radios.count()) {
      const label = (await radios.first().innerText()).trim();
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: "Update status" }).click();
      await page.getByText(new RegExp(`marked ${label}`, "i")).first().waitFor({ timeout: 8000 });
    }
    await page.getByLabel("Courier").fill("Delhivery");
    await page.getByLabel("Tracking number").fill(`TRK${stamp}`);
    await page.getByRole("button", { name: /save tracking/i }).click();
    await page.getByText("Tracking saved").first().waitFor({ timeout: 8000 });
    await shot(page, "a-order");
    const inv = await page.request.get(`/admin/invoice/${id}`);
    expect(inv.ok(), `invoice ${inv.status()}`);
  });

  await step("Home builder loads with draft, preview and publish controls", async () => {
    await page.goto("/admin/home-builder");
    await page.getByRole("button", { name: /Publish/i }).first().waitFor();
    await shot(page, "a-home-builder");
  });

  await step("Reports export CSV", async () => {
    const r = await page.request.get("/api/admin/reports/export?type=sales&range=30d&format=csv");
    expect(r.ok(), `export ${r.status()}`);
    expect((await r.text()).split("\n").length > 1, "empty CSV");
  });

  await step("Clean up: delete test product and category", async () => {
    const d = await page.request.delete(`/api/admin/products/${productId}`);
    expect(d.ok(), `delete product ${d.status()}`);
    const c = await page.request.delete(`/api/admin/r/categories/${catId}`);
    expect(c.ok(), `delete category ${c.status()} ${await c.text()}`);
  });

  await step("No uncaught console errors in admin", async () => {
    expect(errors.length === 0, errors.slice(0, 3).join(" | "));
  });
  await ctx.close();
}

async function permissions() {
  console.log("\nRoles & API protection");
  await step("Invoice PDFs need the right login", async () => {
    const ctx = await newContext();
    const anon = await ctx.request.get("/api/account/orders/SS000/invoice");
    const anonAdmin = await ctx.request.get("/api/admin/orders/x/invoice");
    expect(anon.status() === 401 && anonAdmin.status() === 401, `anonymous invoice download should be refused, got ${anon.status()} / ${anonAdmin.status()}`);
    await ctx.close();
  });

  await step("Anonymous calls to admin APIs are refused", async () => {
    const c = await newContext();
    const r = await c.request.get("/api/admin/r/categories");
    expect(r.status() === 401, `got ${r.status()}`);
    await c.close();
  });
  await step("Cross-site POST is blocked (CSRF origin check)", async () => {
    const c = await browser.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: "https://evil.example" } });
    const r = await c.request.post("/api/cart", { data: { productId: "x", quantity: 1 } });
    expect(r.status() === 403, `got ${r.status()}`);
    await c.close();
  });
  await step("Editor cannot open orders", async () => {
    const c = await newContext();
    await adminLogin(c, "editor@sheshines.in", "Editor@2026");
    const r = await c.request.get("/api/admin/orders/export");
    expect(r.status() === 403, `orders export → ${r.status()}`);
    const ok = await c.request.get("/api/admin/r/categories");
    expect(ok.ok(), `editor catalog → ${ok.status()}`);
    await c.close();
  });
  await step("Support cannot edit the catalogue", async () => {
    const c = await newContext();
    await adminLogin(c, "support@sheshines.in", "Support@2026");
    const r = await c.request.post("/api/admin/r/categories", { data: { name: "Nope" } });
    expect(r.status() === 403, `support create category → ${r.status()}`);
    const o = await c.request.get("/api/admin/orders/export");
    expect(o.ok(), `support orders → ${o.status()}`);
    await c.close();
  });
  await step("Non-image upload is rejected", async () => {
    const c = await newContext({ storageState: ownerState });
    const r = await c.request.post("/api/admin/upload", { multipart: { file: { name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<script>alert(1)</script>") }, folder: "products" } });
    expect(r.status() === 400 || r.status() === 415, `got ${r.status()}`);
    await c.close();
  });
}

async function layouts() {
  console.log("\nResponsive layouts");
  const sizes = [["phone", 390, 844], ["tablet", 768, 1024], ["laptop", 1280, 800], ["desktop", 1440, 900]];
  for (const [n, w, h] of sizes) {
    await step(`No horizontal overflow at ${n} ${w}px (home, category, product, cart)`, async () => {
      const ctx = await newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      for (const url of ["/", "/c/watches", "/products", "/cart"]) {
        await page.goto(url);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over <= 1, `${url} overflows by ${over}px`);
      }
      await page.goto("/");
      await shot(page, `layout-${n}`);
      await ctx.close();
    });
  }
  await step("Admin usable on a phone (menu drawer)", async () => {
    const ctx = await newContext({ viewport: { width: 390, height: 844 }, storageState: ownerState });
    const page = await ctx.newPage();
    await page.goto("/admin/products");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over <= 1, `admin overflows by ${over}px`);
    await page.getByRole("button", { name: /menu/i }).first().click();
    await page.getByRole("link", { name: "Orders" }).first().waitFor();
    await shot(page, "a-mobile-menu");
    await ctx.close();
  });
}

(async () => {
  browser = await chromium.launch();
  try {
    await customerJourney();
    await adminJourney();
    await permissions();
    await layouts();
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (SHOTS) writeFileSync(path.join(SHOTS, "results.json"), JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
})();
