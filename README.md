# SHE SHINES

Women's lifestyle e-commerce: imitation jewellery, footwear, bags, wallets, gifts, watches and beauty. Built for India, starting with Tamil Nadu.

The store and its owner's dashboard are one Next.js application backed by PostgreSQL. Every customer-facing word, image, price, banner, menu, policy and homepage section comes from the database and is edited at **`/admin`**.

---

## 1. Quick start (development)

Requirements: Node 20+ (tested on 22), PostgreSQL 14+ (tested on 16).

```bash
cp .env.example .env            # then edit DATABASE_URL and AUTH_SECRET
npm install
npm run db:migrate              # applies prisma/migrations
npm run db:seed                 # demo catalogue, content, customers & orders
npm run dev                     # http://localhost:3000
```

The demo photos are already in `public/images/demo`. `npm run images:fetch` downloads them again from Unsplash (free licence) if they are ever removed.

## 2. Logins (development only)

| Where | Login | Password / code | Can do |
|---|---|---|---|
| Admin `/admin` | `owner@sheshines.in` | `SheShines@2026` | Everything (Super admin) |
| Admin | `manager@sheshines.in` | `Manager@2026` | Everything except admin users |
| Admin | `editor@sheshines.in` | `Editor@2026` | Catalogue, website content, marketing |
| Admin | `support@sheshines.in` | `Support@2026` | Orders, returns, customers |
| Store `/login` | any 10-digit Indian mobile, e.g. `98765 43210` | **last 5 digits** of the number, e.g. `43210` | Customer account |

**Change every admin password before going live** (Admin → Admin Users & Roles).

The development OTP runs only when `AUTH_DEV_OTP="true"` **and** `APP_ENV` is not `production`. Setting `APP_ENV="production"` switches it off regardless of any other setting, and a unit test checks this. A yellow strip across the top of the store says when development OTP is active.

Demo coupons: `SHINE10` (10% off, first order), `GLOW15`, `JEWEL20`, `FLAT100`, `FREESHIP`.

## 3. Architecture

```
Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS 4)
│
├─ src/app/(store)/…        Customer website — server-rendered from the database
├─ src/app/admin/…          Owner dashboard (/admin) — separate layout, noindex
├─ src/app/api/…            JSON APIs (store, checkout, payments webhook, admin)
├─ src/proxy.ts             Same-origin (CSRF) check on every write; admin redirects
│
├─ src/lib/
│   ├─ pricing.ts           Single source of truth for discounts, coupons, shipping, COD fee
│   ├─ cart.ts / orders.ts  Server-side cart, stock reservation, order creation
│   ├─ payments/            Razorpay order, signature verification, webhook, refunds
│   ├─ auth/                OTP (dev + SMS), customer & admin sessions (signed JWT cookies)
│   ├─ admin/               Resource registry, RBAC, analytics, reports, import/export
│   ├─ storage.ts           Image upload: type sniffing, sharp re-encode → local disk or S3/R2
│   ├─ sanitize.ts          HTML sanitising for admin-written rich text
│   └─ settings.ts          Typed site settings (header, footer, shipping, SEO, social…)
│
└─ prisma/                  Schema, migrations, seed
```

**Key decisions**

- **Money is stored as whole rupees** (integers). All totals are recalculated on the server from current prices and stock at checkout. Browser prices are never trusted.
- **The homepage is a list of sections** stored as `ContentDocument "home"` with `draft` and `published` copies. The Home Page Builder edits the draft. `/?preview=draft` shows it to signed-in admins only. Publish makes it live with no redeploy.
- **Generic admin resources.** About 20 admin screens (categories, banners, coupons, menus, FAQs, delivery zones and more) are driven by one typed field registry (`src/lib/admin/resources.ts`). Adding a field to a screen is a one-line change.
- **Category-specific product fields** are database rows (Admin → Product Attributes), grouped by jewellery, footwear, bags, watches, gifts and makeup. The product form shows only the group that matches the chosen category.
- **Variants** (size or shade, plus colour) carry their own SKU, price and stock. Product stock is the sum of its active variants.

## 4. Database schema

There are 39 tables in `prisma/schema.prisma`. The main groups:

| Area | Tables |
|---|---|
| Catalogue | `Category` (self-referencing for subcategories), `Brand`, `Product`, `ProductImage` (≤5, ordered), `ProductVariant`, `AttributeDefinition` |
| Merchandising | `Collection` + `CollectionProduct`, `PriceCollection`, `Banner`, `PromoMessage`, `SearchTerm`, `SearchLog` |
| Content | `ContentDocument` (homepage draft/published), `Page` (policies, about, contact: draft/published), `Faq`, `MenuItem` (header & footer), `Setting` (JSON per group) |
| Customers | `Customer`, `OtpRequest`, `Address`, `Cart` + `CartItem`, `WishlistItem`, `Review` |
| Orders | `Order`, `OrderItem` (price snapshot), `OrderStatusHistory`, `Payment`, `WebhookEvent` (idempotency), `ReturnRequest`, `Coupon`, `DeliveryZone` |
| Operations | `AdminUser`, `AuditLog`, `Notification`, `BulkEnquiry`, `ContactMessage`, `MessageLog` |

## 5. Migrations

```bash
npm run db:migrate:dev -- --name describe_change   # development: create a migration after editing schema.prisma
npm run db:migrate                                 # production: apply pending migrations (prisma migrate deploy)
npm run db:reset                                   # development only: drop, re-migrate and re-seed
```

## 6. Admin dashboard

Open **`/admin`**. Sections are grouped in the sidebar, and the "Find a section" box filters them. Each role sees only what it may use, and the server enforces the same rules on every API call.

- **Overview:** dashboard (revenue today, this month and all time; order states; customers; sales chart; category sales; best sellers; low stock; recent orders; date filters), reports with CSV/Excel export, notifications, activity log.
- **Sales:** orders (search, filter, status, tracking, invoice, refunds, notes, CSV export), returns, payments, customers (block or unblock), bulk enquiries (New → Contacted → Quoted → Converted → Closed), contact messages, reviews.
- **Catalogue:** products (grouped form, up to 5 photos with drag-to-reorder and main-photo selection, variants, duplicate, bulk publish, CSV/Excel import and export), inventory, categories and subcategories (images, order, SEO, on/off), brands, variants, product attributes.
- **Website:** Home Page Builder (drag-and-drop sections, show/hide, schedule, per-section content and products, Preview, Save draft, Publish), hero banners (desktop and mobile images, schedule), promo strip, header, navigation menus, footer, pages (rich text, draft/preview/publish), FAQs, social media, SEO.
- **Marketing:** **Urgency & Badges**, coupons and offers (percentage, fixed or free shipping; category or product scope; minimum order; maximum discount; usage limits; dates), featured collections, price-based collections, popular searches, wishlist analytics.
- **Settings:** **Company & Billing**, general, **Tax & GST**, location, delivery zones and PIN codes, shipping and free-shipping threshold, payment methods, return rules, search, notifications, analytics IDs (GA4, Meta Pixel), SEO (Search Console verification), admin users and roles.

### Quick buying (fewer taps)

- **One-page checkout.** Address, delivery speed and payment are on one screen, and nothing needs a "Continue" click. Standard delivery is preselected. Payment is preselected too: the customer's last-used method (marked "Last used"), otherwise the first one available. A saved address shows as one card with a "Change" link. A new address saves itself when the order is placed. Typing the PIN fills city, district and state (from India Post's public PIN API when the server can reach it).
- **Login:** the code is checked as soon as the last digit is typed. Coming from checkout, the name step is skipped; the name is taken from the address.
- **Phones and tablets:** a sticky bar on the product page (price, add to bag, Buy now) and on the bag and checkout pages (total and the pay button). "Add to bag" shows a toast with a direct "Checkout" link. On desktop the pay button sits under the order summary.
- **Fewest taps for a returning customer:** product → Buy now → Place order.

### Prices and GST

- **Where to set them:** Admin → Products → Price & GST. Choose **Price includes GST** to type the price the customer pays, or **Price before GST** to type the base price. The site then works out the customer price (rounded to the rupee). Either way a breakdown shows the price before GST, the GST amount, the customer price and the CGST + SGST or IGST split. MRP always includes GST.
- **Rate:** each product can set its own GST rate and HSN code, or inherit them from its category (Admin → Categories), or from the store default (Admin → Settings → Tax & GST).
- **Starter rates:** jewellery 3% (HSN 7117), footwear 5% (6402), bags and wallets 18% (4202), watches 18% (9102), makeup 18% (3304), gifts 18%. **Confirm every rate and HSN code with your accountant** before launch; rates depend on the exact item and its price.
- **Orders:** each order stores the taxable value and GST per line. A coupon discount is shared across items in proportion to their value. Shipping and COD fees are taxed at the main item's rate by default; you can set a fixed rate in Tax & GST.
- **Invoices:** with a GSTIN set, the invoice becomes a **Tax invoice** with HSN, taxable value, GST per line and a CGST/SGST or IGST summary. Same-state delivery uses CGST + SGST; other states use IGST.
- **Reports:** Reports → GST summary (by rate and supply type). Product exports include the GST rate, HSN, price before GST and GST amount.

### Company, billing and validation

- **Company & Billing (Admin → Settings → Company & Billing):** company name, legal name, full address with PIN code, contact number, email, website and GSTIN. A live preview shows how it prints on invoices. The state you enter decides CGST + SGST (same state) or IGST. A GSTIN is checked for format, state code and check digit, and must belong to the company's state. Each order saves the company details as they were when it was placed, so changing them later never alters an issued invoice.
- **Customer billing at checkout:** billing is "same as delivery" by default, so it adds no taps. Unticking it asks for name, contact number, billing address, city, state and PIN code. "Add GST number for a business invoice" takes an optional GSTIN and business name; the GSTIN must belong to the billing state. Repeat customers get last time's billing details pre-filled.
- **Invoices** show Seller, Bill to (with the customer's GSTIN), Ship to and Place of supply with the state code. Admin order pages show the billing details, and the order CSV export includes the customer GSTIN.
- **Validation everywhere you type:** checkout, address book, profile, contact, bulk enquiry, Company & Billing and the general settings' phone and email fields. Errors show as soon as a field is left, and placing or saving jumps to the first problem. The server checks the same rules (`src/lib/india.ts`), so they can't be skipped. The rules cover Indian mobiles (10 digits, starting 6–9; +91 and spaces removed), PIN codes, names, email, website, landlines with STD code and GSTIN.

### Invoice numbers and PDF invoices

- **Numbering:** every confirmed sale gets the next number: COD orders when placed, online orders when the payment arrives. Unpaid orders never use a number. The default format is `SS/26-27/00001`. Numbers are unique and consecutive within each series, and a series restarts at 1 every 1 April when the financial year is part of the number. A database lock makes sure two orders confirmed at the same moment can't share a number.
- **Admin → Company & Billing → Invoice numbering:** prefix (up to 6 letters or digits), financial year as `26-27`, `2026-27` or none, separator `/` or `-`, and 3–8 digits. A live preview shows the next number and counts its characters against GST's 16-character limit. *Next number* lets you continue from an older billing system; it can only move forward. Changing the prefix or year format starts a new series and leaves issued numbers unchanged.
- **PDF:** "Download invoice" on the customer's order page, "Download PDF" on the invoice page, and "PDF" on the admin order page. The file is an A4 tax invoice named after its number (e.g. `Invoice-SS-26-27-00001.pdf`). It includes seller and bill-to GSTINs, HSN, the CGST/SGST or IGST summary, the amount in words and a space for the authorised signatory, and long orders continue onto more pages. Customers can download only their own invoices; staff need order access.
- **Search and export:** admin order search finds invoice numbers, and the order CSV includes the invoice number and date.
- **Before launch:** `npm run db:clear-demo` also restarts numbering at 1, as long as no real invoice has been issued.
- PDFs are made on the server with `pdfkit` (MIT). The fonts in `assets/fonts` (Noto Sans and Bodoni Moda, SIL Open Font License) have the ₹ sign.

### Urgency badges (always real data)

Every message comes from live data, and each one can be switched off or tuned in Admin → Marketing → Urgency & Badges:

- **"Only N left" / "Hurry — only N left"** appears when real stock is at or below your threshold (default 5).
- **"Selling fast — N sold in the last 7 days"** appears only when real orders in that window (excluding pending and cancelled ones) reach your minimum (default 5).
- **"Offer ends in" countdown.** Turn on *Limited-time offer* on a product and set an end time and an after-offer price. When the timer ends, the price changes automatically on the site and in carts, so an expired offer price is never charged. Coupons ending within 7 days also show a countdown on the Offers page.

None of these can be faked from admin. You can't type a stock number or a sold count for display, which keeps the store within consumer-protection rules on misleading urgency.

Before launch, `npm run db:clear-demo` removes the demo orders, reviews, customers and enquiries but keeps the catalogue and content for you to edit.

## 7. Environment variables

See `.env.example`.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `APP_URL` | yes | Public site URL, used for canonical links, the sitemap and the CSRF origin check. Include the sub-path if there is one, e.g. `https://srivelmurugantraders.com/sheshines` |
| `NEXT_PUBLIC_BASE_PATH` | for a sub-path | e.g. `/sheshines`. Set it **before `npm run build`**: it is compiled in. Empty = domain root. |
| `AUTH_SECRET` | yes | 32+ random characters (`openssl rand -hex 32`). The app refuses to start sessions in production without it. |
| `APP_ENV` | yes | `production` on the live site. This hard-disables the development OTP. |
| `AUTH_DEV_OTP` | dev only | `true` turns on the "last 5 digits" OTP outside production |
| `UPLOAD_DIR` | local storage | Folder for uploaded images (default `./storage/uploads`) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | for online payments | Turns on UPI, cards and net banking. Without them only Cash on Delivery is offered. |
| `RAZORPAY_WEBHOOK_SECRET` | for online payments | Verifies `POST /api/payments/razorpay/webhook` |
| `SMS_PROVIDER` + `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` **or** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | for production login | Sends real OTP and order SMS |
| `RESEND_API_KEY`, `EMAIL_FROM` | optional | Order emails to customers who added an email |
| `STORAGE_DRIVER=s3` + `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` | recommended in production | Store images in S3 or Cloudflare R2 instead of local disk |

Analytics IDs, WhatsApp number, social links and store contact details are **not** environment variables. They are set in Admin → Settings.

## 8. External integrations still pending (need your accounts or keys)

| Integration | Status | What is needed |
|---|---|---|
| **Razorpay** (UPI, cards, net banking) | Fully built: server-created orders, checkout widget, HMAC signature verification, webhook with idempotency, refunds from the order screen | Razorpay account and KYC → API keys. Add a webhook to `https://<your-domain>/api/payments/razorpay/webhook` for `payment.captured`, `order.paid`, `payment.failed` and `refund.processed`, with the same secret as `RAZORPAY_WEBHOOK_SECRET`. |
| **SMS OTP** (MSG91 or Twilio) | Built: hashed 6-digit codes, 5-minute expiry, 5 attempts, resend cooldown, rate limits per number and IP | Provider account. MSG91 also needs a DLT-approved OTP template (an Indian requirement). |
| **Email** (Resend) | Built: order-confirmation mail to customers who gave an email, plus a new-order mail to the store | Resend API key and a verified sending domain |
| **Image storage** (S3 or R2) | Built (S3-compatible signed upload via `aws4fetch`) | Bucket, keys and a public URL/CDN. Add the host to `images.remotePatterns` and the CSP `img-src` in `next.config.ts`. |
| **Google Analytics 4 / Meta Pixel** | Built: scripts load only when an ID is set; ecommerce events (view_item, add_to_cart, begin_checkout, purchase) | Measurement ID / Pixel ID in Admin → Settings → Analytics |
| **Google Search Console** | Built: verification meta tag, `/sitemap.xml`, `/robots.txt` | Verification code in Admin → Settings → SEO, then submit the sitemap |
| **WhatsApp Business** | Built: floating chat button and order-help links (wa.me) | Business number in Admin → Settings → General. Automated WhatsApp messages need the WhatsApp Business API (not included). |
| **Instagram feed** | Not built: Instagram and Facebook links and icons only | A Meta app with Instagram Basic Display/Graph access |

Nothing in the app pretends an integration works. Without keys, online payment methods appear as "Coming soon" in checkout and the API refuses them. SMS and email are logged to `MessageLog` and marked as not sent.

## 9. Deployment

Any Node host with PostgreSQL works (a VPS, Railway, Render, Fly.io; Vercel together with Neon or Supabase).

```bash
npm ci
npm run db:migrate
npm run build
npm start                       # keep it running with a process manager (pm2, systemd)
```

- Put the app behind HTTPS (a reverse proxy or the host's TLS). Session cookies are marked `Secure` whenever `APP_URL` starts with `https://`.
- With local image storage on a VPS, keep `UPLOAD_DIR` on a persistent disk. On serverless or multi-instance hosts, use `STORAGE_DRIVER=s3`.
- The rate limiter is in memory, one counter per instance. Across several instances, swap `src/lib/rate-limit.ts` for Redis (Upstash).
- **Backups:** turn on the managed database's daily snapshots and point-in-time recovery, or on a VPS run a cron job such as `pg_dump -Fc $DATABASE_URL > /backups/sheshines-$(date +%F).dump`, keep 14 days, and copy the files off the server (for example `rclone` to S3 or R2). Back up `UPLOAD_DIR` too if images are stored locally. Test a restore once a month with `pg_restore -d <scratch-db> file.dump`.

### Running under a sub-path (srivelmurugantraders.com/sheshines)

The store can live inside another website's address. Nothing in the code names the path; it comes from `NEXT_PUBLIC_BASE_PATH`.

**How it fits together:** the main site keeps running as it is. Its web server forwards every request that starts with `/sheshines` to the store (a Node.js process with its own PostgreSQL database) and passes the path on unchanged. Everything else on the main site is untouched.

1. **A server that runs Node.js 20+.** A VPS (DigitalOcean, AWS Lightsail, Hostinger VPS and similar), or a cPanel host with a "Setup Node.js App" tool. Plain PHP-only shared hosting can't run the store.
2. **A PostgreSQL database.** On the same VPS, or a managed one such as Neon or Supabase (free tiers work). Put its address in `DATABASE_URL`.
3. **Build with the path:**
   ```bash
   cp .env.example .env      # fill in DATABASE_URL, AUTH_SECRET, APP_ENV=production, keys
   # in .env: NEXT_PUBLIC_BASE_PATH="/sheshines"
   #          APP_URL="https://srivelmurugantraders.com/sheshines"
   npm ci
   npm run db:migrate
   npm run db:seed            # optional: demo catalogue; later run npm run db:clear-demo
   npm run build
   ```
4. **Keep it running:** `pm2 start deploy/ecosystem.config.cjs` (see the file), or your host's Node.js app tool.
5. **Forward the path from the main site:**
   - **Nginx:** `deploy/nginx-sheshines.conf`.
   - **Apache with root access:** `deploy/apache-sheshines.conf`.
   - **cPanel "Setup Node.js App":** set *Application URL* to `srivelmurugantraders.com/sheshines`, *Application root* to the project folder and *Startup file* to `node_modules/next/dist/bin/next`, add the variables from step 3 there, and run the build. Hosts differ here, so check the result with step 6.
   - **Main site on Vercel or Netlify:** add a rewrite of `/sheshines/:path*` to `https://<store-host>/sheshines/:path*`, and host the store separately (for example on Vercel with the same two variables).
6. **Check it:** open `https://srivelmurugantraders.com/sheshines` and `/sheshines/admin`. From a computer with the project, `ORIGIN=https://srivelmurugantraders.com NEXT_PUBLIC_BASE_PATH=/sheshines npm run test:subpath` walks the store and admin and fails on any link, image or request that leaves the path. It places a Cash on Delivery order with a demo customer, so run it before `db:clear-demo`, or not at all on a live shop.
7. **Search engines and payments:**
   - `robots.txt` is only read at the domain root, so copy the lines from `https://srivelmurugantraders.com/sheshines/robots.txt` into the main site's `/robots.txt`. The sitemap is at `/sheshines/sitemap.xml`; submit it in Search Console.
   - The Razorpay webhook address becomes `https://srivelmurugantraders.com/sheshines/api/payments/razorpay/webhook`.

Login cookies belong to srivelmurugantraders.com, and use names that start with `ss_`, so they don't clash with the main site.

## 10. Tests

```bash
npm run typecheck               # tsc --noEmit
npm test                        # unit tests (pricing, security)
npm run build && npm start      # then, in another terminal:
npm run test:e2e                # Playwright journeys against http://localhost:3000 (BASE_URL to change)
npm run test:subpath           # after building with NEXT_PUBLIC_BASE_PATH=/sheshines: nothing escapes the sub-path
```

The end-to-end suite makes four admin login attempts. Admin login allows 10 attempts per IP every 15 minutes, so restart the server between back-to-back runs. Set `SHOTS=<folder>` to save screenshots.

**Results, last run (production build, freshly seeded database):**

- Type check: clean. Production build: succeeds.
- Unit tests: **35 / 35 passed.**
  - Pricing: discount %, coupon rules (minimum, cap, scope, first order, free shipping), free-shipping threshold, COD fee, express delivery, invoice numbering (financial-year change at midnight IST on 1 April, format, 16-character limit, amount in words in lakh/crore), validation rules (GSTIN check digit against a published sample, state match, mobile, PIN, email, website, company and billing schemas), GST split of inclusive prices, before-GST to customer price, order GST with coupon sharing that reconciles to the paisa.
  - Security: Razorpay payment signature and webhook verification; dev OTP is impossible in production; image type sniffing; HTML sanitising (script, event handler and `javascript:` removal); safe links; phone normalising; CSV formula-injection guard; role permissions; product validation.
- End-to-end: **42 / 42 passed.**
  - Customer, on a phone: home → search (live suggestions and no-results help) → category filter and sort → product (SKU, PIN delivery check) → offer countdown, low-stock note and GST line on real seeded data → guest wishlist → add to bag → cart persists after reload → coupon → login with OTP (auto-verified, straight back to checkout) → guest wishlist merged into the account → one-page checkout (bad PIN flagged and blocks the order; other-state GSTIN refused, Tamil Nadu GSTIN accepted; delivery and payment preselected) → online payment correctly refused without keys → Cash on Delivery → confirmation → My Orders and GST invoice billed to the business with its GSTIN → invoice number in the SS/26-27/00001 format → PDF download (real PDF, named after the invoice number) → cancel order. No console errors.
  - Admin, on desktop: login form → wrong password rejected → create category → add product with uploaded photo → publish → live on the store → GST breakdown in both price modes → Company & Billing validation (live errors, server refuses bad data, valid save) → invoice numbering (preview, refuses going backwards and over-long formats, export has invoice numbers, admin PDF download) → Tax & GST and Urgency settings pages → edit price → store updated → update stock → order status, tracking and invoice → home builder → report CSV export → clean-up. No console errors.
  - Security: anonymous invoice PDF downloads refused (401); anonymous admin API refused (401); cross-site POST blocked (403); Editor refused on orders; Support refused on catalogue edits; a fake image upload rejected.
  - Layout: no sideways scrolling at 390, 768, 1280 and 1440 px; admin usable on a phone.

Bugs found and fixed during testing:
- Admin categories created without a typed slug failed.
- Screen-reader-only labels made admin tables scroll sideways on phones.
- The dashboard grid overflowed on phones.
- Header menus spilled off-screen on tablets.
- The mobile tab bar's counts had no accessible name.
- The order confirmation could open scrolled down.
- Hero text was hard to read over bright photos.
- Plus several hydration and client/server import errors.

## 11. Production launch checklist

- [ ] `APP_ENV=production` (the development OTP is now off) and `AUTH_DEV_OTP` removed
- [ ] `AUTH_SECRET` set to a fresh 32+ character random value
- [ ] `APP_URL` set to the real https domain (with `/sheshines` and `NEXT_PUBLIC_BASE_PATH=/sheshines` if the store runs under the main site)
- [ ] `npm run db:migrate` on the production database, then `npm run db:seed` **once** for the starter content, then `npm run db:clear-demo`
- [ ] Change all four demo admin passwords, or delete those users and create real ones
- [ ] Replace demo products, photos, banners and reviews with your own (all in /admin)
- [ ] Edit About, Contact, Shipping, Returns, Privacy and Terms pages (Admin → Pages). The demo text is a starting point, not legal advice.
- [ ] Invoice numbering format chosen (Company & Billing); `db:clear-demo` restarts it at 1
- [ ] Company & Billing filled in (name, address, PIN, phone, email, website, GSTIN), and every category's GST rate and HSN code checked with your accountant (Admin → Company & Billing, Settings → Tax & GST, Categories)
- [ ] Store name, support phone, email and WhatsApp in Admin → Settings → General
- [ ] Delivery zones and PIN codes, shipping fees and free-shipping threshold checked
- [ ] SMS provider keys set and a real OTP tested on your own phone
- [ ] Razorpay live keys and webhook set, then a ₹1 test payment and a refund made
- [ ] Email (Resend) domain verified, if used
- [ ] Image storage moved to S3 or R2 (or a persistent disk confirmed)
- [ ] GA4, Meta Pixel and Search Console IDs added. Sitemap submitted.
- [ ] Database backups scheduled and one restore tested
- [ ] HTTPS on; test `/admin` login lockout and that `/admin` is not indexed (it sends `noindex`)
- [ ] Full order placed on a real phone: browse → pay → confirmation SMS → mark shipped in admin → tracking visible to the customer

## Design notes

- **Palette:** white `#ffffff`, charcoal ink `#231c20`, champagne gold `#c6a36a` (deep `#8c6a35` for text, `#a8742a` for chart marks), blush `#f7e1e1`, rose accent `#b5485d` and mist grey `#f6f4f2`.
- **Type:** Bodoni Moda for display and Jost for interface text. Rounded pill buttons, soft shadows, glass header, one reveal animation per view, and `prefers-reduced-motion` respected.
- **Mobile first:** sticky search header, bottom tab bar (Home, Categories, Wishlist, Bag, Account), two-up product grids and a slide-in filter panel.
- **Design references:** Zara, H&M, Nykaa, Myntra and Ajio were studied for patterns only (discovery rails, slide-in filters, one-page checkout). No branding or layouts were copied.
- **Design skills:** the design work used the Claude Code skills available in this environment, *frontend-design* and *dataviz* (chart colours checked with its palette validator). No third-party GitHub skill was installed. Skill marketplaces could not be verified from this sandbox, and the brief says not to install unverified repositories.
