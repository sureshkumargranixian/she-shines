import type { Field } from "./resources";
import type { Permission } from "./permissions";

export type SettingsGroup = {
  key: string;
  title: string;
  description: string;
  permission: Permission;
  fields: Field[];
  related?: { label: string; href: string; description: string }[];
};

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY"].map((s) => ({
  value: s,
  label: s.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()),
}));

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    key: "general",
    title: "General Settings",
    description: "Store name, contact details and WhatsApp support.",
    permission: "settings",
    fields: [
      { name: "storeName", label: "Store name", type: "text", required: true, max: 60, width: "half" },
      { name: "tagline", label: "Tagline", type: "text", max: 160, width: "half" },
      { name: "supportPhone", label: "Support phone", type: "text", max: 30, width: "half" },
      { name: "supportEmail", label: "Support email", type: "text", max: 120, width: "half" },
      { name: "whatsapp", label: "WhatsApp number", type: "text", max: 15, width: "half", help: "Country code + number, digits only (e.g. 919876543210)" },
      { name: "supportHours", label: "Support hours", type: "text", max: 80, width: "half" },
      { name: "address", label: "Business address (shown on invoices & Contact page)", type: "textarea", max: 300 },
      { name: "whatsappButton", label: "Show floating WhatsApp chat button", type: "boolean", width: "half" },
    ],
  },
  {
    key: "header",
    title: "Header Management",
    description: "Search bar text, sticky header and the delivery location bar.",
    permission: "content",
    fields: [
      { name: "searchPlaceholder", label: "Search bar placeholder", type: "text", max: 60 },
      { name: "sticky", label: "Keep header visible while scrolling", type: "boolean", width: "half" },
      { name: "showLocationBar", label: "Show ‘Delivering to’ location bar", type: "boolean", width: "half" },
    ],
    related: [
      { label: "Navigation menu", href: "/admin/r/menu-header", description: "Links in the main menu" },
      { label: "Offer strip messages", href: "/admin/r/promos", description: "Rotating messages above the header" },
      { label: "Popular searches", href: "/admin/r/search-terms", description: "Suggestions under the search bar" },
    ],
  },
  {
    key: "location",
    title: "Location Settings",
    description: "How shoppers set their delivery location. Delivery times by PIN code are set in Delivery Zones.",
    permission: "settings",
    fields: [
      { name: "promptText", label: "Prompt text", type: "text", max: 60, help: "Shown after ‘Delivering to:’ before a location is chosen" },
      { name: "enableGeolocation", label: "Offer ‘Use my current location’", type: "boolean" },
      { name: "serviceMessage", label: "Service area message", type: "textarea", max: 300 },
    ],
    related: [{ label: "Delivery zones", href: "/admin/r/delivery-zones", description: "PIN codes, delivery days and COD availability" }],
  },
  {
    key: "search",
    title: "Search Settings",
    description: "What shoppers see when they open the search bar.",
    permission: "marketing",
    fields: [
      { name: "showPopular", label: "Show popular searches", type: "boolean", width: "half" },
      { name: "showRecent", label: "Show the shopper’s recent searches", type: "boolean", width: "half" },
    ],
    related: [{ label: "Popular search terms", href: "/admin/r/search-terms", description: "Add, remove and order popular searches" }],
  },
  {
    key: "tax",
    title: "Tax & GST",
    description: "GSTIN, the state you ship from and default GST rates. Customer prices always include GST; invoices show the taxable value and CGST + SGST or IGST.",
    permission: "settings",
    fields: [
      { name: "gstin", label: "GSTIN", type: "text", max: 15, width: "half", help: "15 characters, printed on tax invoices" },
      { name: "legalName", label: "Legal business name", type: "text", max: 120, width: "half", help: "As registered for GST (optional)" },
      { name: "storeState", label: "State you ship from", type: "text", max: 60, required: true, width: "half", help: "Same-state orders get CGST + SGST; other states get IGST" },
      { name: "defaultGstRate", label: "Default GST rate", type: "percent", max: 40, width: "half", help: "Used when neither the product nor its category has a rate" },
      { name: "chargesFollowItems", label: "Shipping & COD charges use the main item's GST rate", type: "boolean", width: "half", help: "Usual treatment for delivery charged with goods (composite supply)" },
      { name: "chargesGstRate", label: "GST on shipping & COD charges (if the option above is off)", type: "percent", max: 40, width: "half" },
      { name: "newProductsPriceIncludesGst", label: "New products: type prices including GST", type: "boolean", width: "half", help: "Off = type the price before GST and let admin add it" },
      { name: "showGstOnProductPage", label: "Show the GST amount under the price on product pages", type: "boolean", width: "half" },
    ],
    related: [{ label: "Category GST rates", href: "/admin/r/categories", description: "Set a rate and HSN code per category — products inherit it" }],
  },
  {
    key: "urgency",
    title: "Urgency & Badges",
    description: "Badges that help shoppers decide faster. Every badge uses real data: live stock, actual recent sales and offer end times that really change the price.",
    permission: "marketing",
    fields: [
      { name: "showLowStock", label: "Show ‘Only N left’", type: "boolean", width: "half" },
      { name: "lowStockAt", label: "…when stock is at or below", type: "number", min: 1, width: "half" },
      { name: "showSellingFast", label: "Show ‘Selling fast’", type: "boolean", width: "half" },
      { name: "sellingFastMinSold", label: "…when at least this many units sold", type: "number", min: 1, width: "half" },
      { name: "sellingFastDays", label: "…within this many days", type: "number", min: 1, width: "half" },
      { name: "showRecentSales", label: "Show the sold count on product pages (e.g. ‘12 sold in the last 7 days’)", type: "boolean", width: "half" },
      { name: "showOfferCountdown", label: "Show ‘Offer ends in’ timers for limited-time prices", type: "boolean", width: "half", help: "Set an offer end time on a product (Products → Pricing)" },
    ],
  },
  {
    key: "shipping",
    title: "Shipping Settings",
    description: "Delivery charges, free-delivery threshold, express delivery and Cash on Delivery.",
    permission: "settings",
    fields: [
      { name: "flatFee", label: "Standard delivery fee (₹)", type: "money", width: "third" },
      { name: "freeShippingThreshold", label: "Free delivery above (₹)", type: "money", width: "third", help: "0 = always charge delivery" },
      { name: "defaultDeliveryDays", label: "Default delivery days", type: "number", min: 1, width: "third", help: "For PIN codes outside your delivery zones" },
      { name: "expressEnabled", label: "Offer express delivery", type: "boolean", width: "third" },
      { name: "expressFee", label: "Express fee (₹)", type: "money", width: "third" },
      { name: "expressDaysSaved", label: "Express saves (days)", type: "number", min: 1, width: "third" },
      { name: "codEnabled", label: "Allow Cash on Delivery", type: "boolean", width: "third" },
      { name: "codFee", label: "COD handling fee (₹)", type: "money", width: "third" },
      { name: "codMaxOrder", label: "COD maximum order (₹)", type: "money", width: "third" },
      { name: "restrictToZones", label: "Only deliver to PIN codes in Delivery Zones", type: "boolean" },
    ],
    related: [{ label: "Delivery zones", href: "/admin/r/delivery-zones", description: "Delivery days and COD per PIN code area" }],
  },
  {
    key: "payments",
    title: "Payment Methods",
    description: "Choose which payment options appear at checkout. Online payments need Razorpay keys on the server (see README).",
    permission: "settings",
    fields: [
      { name: "upi", label: "UPI", type: "boolean", width: "half" },
      { name: "card", label: "Credit / debit cards", type: "boolean", width: "half" },
      { name: "netbanking", label: "Net banking", type: "boolean", width: "half" },
      { name: "cod", label: "Cash on Delivery", type: "boolean", width: "half" },
    ],
  },
  {
    key: "returns",
    title: "Returns & Cancellations",
    description: "When customers may cancel or return orders from their account.",
    permission: "settings",
    fields: [
      { name: "returnWindowDays", label: "Return window after delivery (days)", type: "number", min: 0, width: "half", help: "0 = returns not allowed online" },
      { name: "cancellableStatuses", label: "Customers can cancel while the order is", type: "multiselect", options: STATUSES },
    ],
  },
  {
    key: "social",
    title: "Social Media",
    description: "Links shown in the footer and the homepage social section.",
    permission: "content",
    fields: [
      { name: "instagram", label: "Instagram URL", type: "text", max: 200, width: "half" },
      { name: "facebook", label: "Facebook URL", type: "text", max: 200, width: "half" },
      { name: "youtube", label: "YouTube URL (optional)", type: "text", max: 200, width: "half" },
      { name: "instagramHandle", label: "Instagram handle", type: "text", max: 60, width: "half" },
      { name: "instagramFeedEnabled", label: "Show Instagram posts on the homepage", type: "boolean" },
      { name: "instagramPosts", label: "Instagram post links", type: "textarea", max: 2000, help: "One public post URL per line (e.g. https://www.instagram.com/p/ABC123/). Up to 6 are shown." },
    ],
  },
  {
    key: "footer",
    title: "Footer Management",
    description: "Footer text and copyright. Footer links are managed in Footer Links; policy pages in Website Pages.",
    permission: "content",
    fields: [
      { name: "about", label: "About text", type: "textarea", max: 500 },
      { name: "copyright", label: "Copyright line", type: "text", max: 120, help: "{year} is replaced with the current year" },
      { name: "showPaymentIcons", label: "Show accepted payment methods", type: "boolean" },
    ],
    related: [
      { label: "Footer links", href: "/admin/r/menu-footer", description: "Links in the footer columns" },
      { label: "Website pages", href: "/admin/pages", description: "About, policies, contact and more" },
      { label: "Social media", href: "/admin/settings/social", description: "Instagram, Facebook and WhatsApp" },
    ],
  },
  {
    key: "seo",
    title: "SEO Management",
    description: "Default search-engine titles and descriptions. Products, categories and pages can override these individually.",
    permission: "settings",
    fields: [
      { name: "defaultTitle", label: "Home page title", type: "text", max: 80 },
      { name: "titleTemplate", label: "Title template", type: "text", max: 80, help: "%s is replaced with the page name" },
      { name: "defaultDescription", label: "Default description", type: "textarea", max: 170 },
      { name: "ogImage", label: "Social sharing image", type: "image" },
      { name: "googleVerification", label: "Google Search Console verification code", type: "text", max: 100, help: "Only the content value of the meta tag" },
    ],
    related: [
      { label: "Sitemap", href: "/sitemap.xml", description: "Submit this URL in Google Search Console" },
      { label: "Analytics", href: "/admin/settings/analytics", description: "Google Analytics 4 and Meta Pixel" },
    ],
  },
  {
    key: "analytics",
    title: "Analytics & Tracking",
    description: "Connect Google Analytics 4 and Meta Pixel. Leave empty to disable.",
    permission: "settings",
    fields: [
      { name: "ga4Id", label: "GA4 Measurement ID", type: "text", max: 20, width: "half", help: "Looks like G-XXXXXXXXXX" },
      { name: "metaPixelId", label: "Meta Pixel ID", type: "text", max: 20, width: "half", help: "Digits only" },
    ],
  },
  {
    key: "notifications",
    title: "Notification Settings",
    description: "Alerts for you and messages to customers. SMS and email need provider keys on the server (see README).",
    permission: "settings",
    fields: [
      { name: "adminEmail", label: "Send admin alerts to (email)", type: "text", max: 120 },
      { name: "orderSms", label: "Text customers order updates (SMS)", type: "boolean", width: "half" },
      { name: "orderEmail", label: "Email customers order updates", type: "boolean", width: "half" },
      { name: "lowStockAlerts", label: "Low-stock alerts", type: "boolean", width: "half" },
    ],
  },
];

export const getSettingsGroup = (key: string) => SETTINGS_GROUPS.find((g) => g.key === key) || null;
