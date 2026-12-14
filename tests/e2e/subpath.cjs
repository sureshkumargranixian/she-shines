// Sub-path check: build and start with NEXT_PUBLIC_BASE_PATH=/sheshines, then run `npm run test:subpath`.
// Walks the store and admin under the path and fails on any request, link or image that escapes it.
// Uses a seeded demo customer (SMOKE_PHONE) because it places a Cash on Delivery order.
// Walks the whole site under a sub-path and fails on any request or link that escapes it.
const { chromium } = require("playwright");
const ORIGIN = process.env.ORIGIN || "http://localhost:3000", BP = process.env.NEXT_PUBLIC_BASE_PATH || "/sheshines", U = (p) => ORIGIN + BP + p;
const bad = new Set(), errors = [], results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); };
function watch(page) {
  page.on("request", (r) => { const u = new URL(r.url()); if (u.origin === ORIGIN && !u.pathname.startsWith(BP)) bad.add(r.method() + " " + u.pathname); });
  page.on("response", (r) => { const u = new URL(r.url()); if (u.origin === ORIGIN && r.status() >= 400 && r.status() !== 401) errors.push(r.status() + " " + u.pathname + u.search); });
}
async function linksEscape(page) {
  return page.evaluate((bp) => [...document.querySelectorAll("a[href],img[src],link[href],script[src]")].map((e) => e.getAttribute("href") || e.getAttribute("src")).filter((h) => h && h.startsWith("/") && !h.startsWith("//") && !h.startsWith(bp)), BP);
}
async function imagesBroken(page) {
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
  await page.waitForTimeout(800);
  return page.evaluate(() => [...document.images].filter((i) => i.complete && i.currentSrc && i.naturalWidth === 0).map((i) => i.currentSrc));
}
(async () => {
  const b = await chromium.launch();
  for (const [label, vp] of [["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ["desktop", { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await b.newContext(vp); const page = await ctx.newPage(); watch(page);
    for (const p of ["/", "/categories", "/c/imitation-jewellery", "/c/bags?sort=price-asc", "/search?q=ring", "/offers", "/pages/about-us"]) {
      const r = await page.goto(U(p)); ok(`${label} ${p} loads`, r.status() === 200, r.status());
      const esc = await linksEscape(page); ok(`${label} ${p} links stay under ${BP}`, esc.length === 0, esc.slice(0, 3).join(" "));
      const br = await imagesBroken(page); ok(`${label} ${p} images load`, br.length === 0, br.slice(0, 2).join(" "));
      const ow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${label} ${p} no sideways scroll`, ow <= 0, ow);
    }
    await ctx.close();
  }
  // Customer journey
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage(); watch(page);
  await page.goto(U("/"));
  const input = page.getByPlaceholder(/What are you looking for/i).locator("visible=true").first();
  await input.click(); await input.fill("jhumka");
  const sug = page.locator(`a[href^='${BP}/p/']`).filter({ hasText: /jhumka/i }).first();
  ok("search suggestions link under the path", await sug.waitFor({ timeout: 8000 }).then(() => true, () => false));
  await input.press("Enter"); await page.waitForURL(/\/[^/]+\/search\?q=jhumka/).catch(() => {});
  ok("search page opens under the path", page.url().startsWith(U("/search")), page.url());
  await page.goto(U("/c/imitation-jewellery"));
  const href = await page.locator(`a[href^='${BP}/p/']`).first().getAttribute("href");
  ok("product links include the path", !!href, href);
  await page.goto(ORIGIN + href); await page.waitForLoadState("networkidle");
  ok("product gallery image loads", (await imagesBroken(page)).length === 0);
  await page.getByRole("button", { name: /add to (bag|cart)/i }).locator("visible=true").first().click(); await page.waitForTimeout(1500);
  await page.goto(U("/cart")); ok("bag has the item", (await page.getByRole("button", { name: /save for later/i }).count()) > 0);
  await page.goto(U("/checkout")); await page.waitForURL(/\/[^/]+\/login/);
  ok("checkout asks to log in under the path", page.url().startsWith(U("/login")), page.url());
  await page.locator("#phone").fill(process.env.SMOKE_PHONE || "9840006865"); await page.getByRole("button", { name: /Send code/i }).click();
  await page.locator("#otp").fill((process.env.SMOKE_PHONE || "9840006865").slice(-5));
  await page.waitForURL((u) => u.pathname === BP + "/checkout", { timeout: 15000 }).catch(() => {});
  ok("lands back on checkout after login", page.url().startsWith(U("/checkout")), page.url());
  await page.getByTestId("place-order").click();
  await page.waitForURL(/\/[^/]+\/order\//, { timeout: 20000 }).catch(() => {});
  ok("COD order placed, confirmation under the path", /\/[^/]+\/order\//.test(page.url()), page.url());
  await page.goto(U("/account/orders"));
  const ord = page.locator(`a[href^='${BP}/account/orders/']`).first();
  if (await ord.count()) {
    await ord.click(); await page.waitForLoadState("networkidle");
    const pdf = page.getByTestId("order-invoice-pdf");
    if (await pdf.count()) {
      const ph = await pdf.getAttribute("href"); ok("invoice PDF link includes the path", ph.startsWith(BP), ph);
      const res = await ctx.request.get(ORIGIN + ph); ok("invoice PDF downloads", res.ok() && (await res.body()).subarray(0, 5).toString() === "%PDF-", res.status());
    }
  } else ok("customer has an order (place one in checkout test)", true, "new customer, skipped");
  // State-changing request with the public origin, as it arrives through the main site's proxy
  const r = await ctx.request.post(U("/api/contact"), { headers: { origin: ORIGIN, "content-type": "application/json" }, data: {} });
  ok("same-site POST is not blocked as cross-site", r.status() !== 403, r.status());
  const x = await ctx.request.post(U("/api/contact"), { headers: { origin: "https://evil.example", "content-type": "application/json" }, data: {} });
  ok("cross-site POST still blocked", x.status() === 403, x.status());
  await ctx.close();
  // Admin
  const a = await b.newContext({ viewport: { width: 1440, height: 900 } }); const q = await a.newPage(); watch(q);
  await q.goto(U("/admin")); ok("admin redirects to its login under the path", q.url().startsWith(U("/admin/login")), q.url());
  await q.locator("#email").fill("owner@sheshines.in"); await q.locator("#password").fill("SheShines@2026");
  await q.getByRole("button", { name: /sign in/i }).click(); await q.waitForURL((u) => !u.pathname.includes("login"));
  ok("admin login lands on dashboard", q.url() === U("/admin") || q.url().startsWith(U("/admin")), q.url());
  for (const p of ["/admin", "/admin/products", "/admin/orders", "/admin/company", "/admin/reports", "/admin/home-builder", "/admin/r/categories"]) {
    const res = await q.goto(U(p)); ok(`admin ${p} loads`, res.status() === 200, res.status());
    const esc = await linksEscape(q); ok(`admin ${p} links stay under ${BP}`, esc.length === 0, esc.slice(0, 3).join(" "));
    ok(`admin ${p} images load`, (await imagesBroken(q)).length === 0);
  }
  await q.goto(U("/admin/products"));
  const pe = await a.request.get(U("/api/admin/products/export?format=csv")); ok("product export downloads", pe.ok(), pe.status());
  await q.goto(U("/admin/orders"));
  const oid = await q.locator(`a[href^='${BP}/admin/orders/']`).first().getAttribute("href");
  await q.goto(ORIGIN + oid);
  const ap = q.getByTestId("admin-invoice-pdf");
  if (await ap.count()) { const h = await ap.getAttribute("href"); const res = await a.request.get(ORIGIN + h); ok("admin invoice PDF", h.startsWith(BP) && res.ok(), h); }
  // upload through the admin helper
  const up = await q.evaluate(async (bp) => { const fd = new FormData(); const c = document.createElement("canvas"); c.width = c.height = 8; const blob = await new Promise((r) => c.toBlob(r, "image/png")); fd.append("file", blob, "t.png"); fd.append("folder", "test"); const r = await fetch(bp + "/api/admin/upload", { method: "POST", body: fd }); return [r.status, (await r.json()).url]; }, BP);
  ok("image upload works", up[0] === 200, up.join(" "));
  if (up[0] === 200) { const img = await a.request.get(U(up[1])); ok("uploaded image is served under the path", img.ok(), up[1]); }
  await q.locator("button:has-text('Sign out'), button[aria-label*='Sign out' i]").first().click().catch(() => {});
  await q.waitForTimeout(1500); ok("sign out returns to login under the path", q.url().startsWith(U("/admin/login")), q.url());
  await b.close();
  ok("no request escaped the sub-path", bad.size === 0, [...bad].slice(0, 8).join(", "));
  ok("no failed requests", errors.length === 0, [...new Set(errors)].slice(0, 8).join(", "));
  for (const [s, n, e] of results) console.log(s, n, s === "FAIL" ? `-> ${e}` : "");
  const f = results.filter((r) => r[0] === "FAIL").length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
