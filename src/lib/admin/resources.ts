/**
 * Config-driven admin resources. Each entry produces a list + form screen in
 * the admin (/admin/r/<key>) and a validated CRUD API (/api/admin/r/<key>).
 * Keep this file serialisable (no functions) — it is shared with client components.
 */
import type { Permission } from "./permissions";

export type FieldType =
  | "text"
  | "textarea"
  | "richtext"
  | "number"
  | "money"
  | "percent"
  | "boolean"
  | "select"
  | "multiselect"
  | "relation"
  | "multirelation"
  | "image"
  | "datetime"
  | "color"
  | "tags"
  | "password"
  | "slug"
  | "readonly";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  source?: "categories" | "rootCategories" | "subcategories" | "products" | "brands" | "collections" | "attributeGroups";
  from?: string; // slug source field
  max?: number;
  min?: number;
  width?: "full" | "half" | "third";
  group?: string;
  default?: unknown;
};

export type Resource = {
  key: string;
  label: string;
  singular: string;
  description: string;
  model: string;
  permission: Permission;
  fields: Field[];
  columns: { name: string; label: string; type?: "image" | "boolean" | "date" | "money" | "badge" | "relation" | "count"; relation?: string }[];
  searchFields: string[];
  orderBy: Record<string, "asc" | "desc">[];
  sortable?: boolean;
  where?: Record<string, unknown>;
  createDefaults?: Record<string, unknown>;
  include?: Record<string, unknown>;
  canCreate?: boolean;
  canDelete?: boolean;
  previewHref?: string; // e.g. "/c/{slug}"
  filters?: { name: string; label: string; options: { value: string; label: string }[] }[];
};

const active: Field = { name: "active", label: "Visible on website", type: "boolean", default: true, width: "half" };
const schedule: Field[] = [
  { name: "startsAt", label: "Start showing on", type: "datetime", width: "half", help: "Leave empty to start immediately" },
  { name: "endsAt", label: "Stop showing on", type: "datetime", width: "half", help: "Leave empty to keep showing" },
];
const seo: Field[] = [
  { name: "seoTitle", label: "SEO title", type: "text", max: 70, group: "SEO", help: "Shown in Google results and browser tabs (≈60 characters)" },
  { name: "seoDescription", label: "SEO description", type: "textarea", max: 170, group: "SEO", help: "≈155 characters summarising the page" },
];
const GROUPS = ["jewellery", "footwear", "bags", "wallets", "watches", "gifts", "makeup", "general"].map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) }));
const menuFields = (menu: string): Field[] => [
  { name: "label", label: "Label", type: "text", required: true, max: 40, width: "half" },
  { name: "href", label: "Link", type: "text", required: true, max: 300, width: "half", help: "e.g. /c/bags, /offers or a full https:// URL" },
  ...(menu === "header" ? [{ name: "highlight", label: "Highlight (accent colour)", type: "boolean" as const, width: "half" as const }] : []),
  active,
];

export const RESOURCES: Resource[] = [
  {
    key: "categories",
    label: "Categories",
    singular: "Category",
    description: "Top-level categories shown in the menu, category circles and category cards.",
    model: "category",
    permission: "catalog",
    where: { parentId: null },
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["name", "slug"],
    previewHref: "/c/{slug}",
    include: { _count: { select: { children: true, products: true } } },
    columns: [
      { name: "image", label: "", type: "image" },
      { name: "name", label: "Name" },
      { name: "_count.children", label: "Subcategories", type: "count" },
      { name: "attributeGroup", label: "Attribute set", type: "badge" },
      { name: "gstRate", label: "GST %" },
      { name: "featured", label: "Featured", type: "boolean" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 60, width: "half" },
      { name: "slug", label: "URL slug", type: "slug", from: "name", width: "half", help: "Used in the web address: /c/<slug>" },
      { name: "description", label: "Short description", type: "textarea", max: 300 },
      { name: "image", label: "Category image (square)", type: "image", width: "half" },
      { name: "bannerImage", label: "Banner image (wide, optional)", type: "image", width: "half" },
      { name: "attributeGroup", label: "Product attribute set", type: "select", options: GROUPS, default: "general", width: "half", help: "Controls which extra fields appear on products in this category" },
      { name: "gstRate", label: "GST rate for this category", type: "percent", max: 40, width: "half", help: "Empty = store default. Products inherit this unless they set their own." },
      { name: "hsnCode", label: "HSN code", type: "text", max: 8, width: "half", help: "Printed on invoices, e.g. 7117 for imitation jewellery" },
      { name: "featured", label: "Show in featured category cards", type: "boolean", width: "half", default: true },
      { name: "showInNav", label: "Show in navigation", type: "boolean", default: true, width: "half" },
      active,
      ...seo,
    ],
  },
  {
    key: "subcategories",
    label: "Subcategories",
    singular: "Subcategory",
    description: "Unlimited subcategories under each category.",
    model: "category",
    permission: "catalog",
    where: { parentId: { not: null } },
    sortable: true,
    orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    searchFields: ["name", "slug"],
    previewHref: "/c/{slug}",
    include: { parent: { select: { name: true } }, _count: { select: { products: true } } },
    columns: [
      { name: "image", label: "", type: "image" },
      { name: "name", label: "Name" },
      { name: "parent.name", label: "Parent category", type: "relation" },
      { name: "_count.products", label: "Products", type: "count" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "parentId", label: "Parent category", type: "relation", source: "categories", required: true, width: "half" },
      { name: "name", label: "Name", type: "text", required: true, max: 60, width: "half" },
      { name: "slug", label: "URL slug", type: "slug", from: "name", width: "half" },
      { name: "attributeGroup", label: "Product attribute set", type: "select", options: GROUPS, default: "general", width: "half" },
      { name: "gstRate", label: "GST rate", type: "percent", max: 40, width: "half", help: "Empty = use the parent category's rate" },
      { name: "hsnCode", label: "HSN code", type: "text", max: 8, width: "half", help: "Empty = parent category's" },
      { name: "description", label: "Short description", type: "textarea", max: 300 },
      { name: "image", label: "Image", type: "image", width: "half" },
      active,
      ...seo,
    ],
  },
  {
    key: "brands",
    label: "Brands",
    singular: "Brand",
    description: "Brands used for product filters and search.",
    model: "brand",
    permission: "catalog",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["name"],
    include: { _count: { select: { products: true } } },
    columns: [
      { name: "logo", label: "", type: "image" },
      { name: "name", label: "Name" },
      { name: "_count.products", label: "Products", type: "count" },
      { name: "active", label: "Active", type: "boolean" },
    ],
    fields: [
      { name: "name", label: "Brand name", type: "text", required: true, max: 60, width: "half" },
      { name: "slug", label: "Slug", type: "slug", from: "name", width: "half" },
      { name: "logo", label: "Logo", type: "image", width: "half" },
      { ...active, label: "Active" },
    ],
  },
  {
    key: "attributes",
    label: "Product Attributes",
    singular: "Attribute",
    description: "Category-specific product fields (e.g. plating for jewellery, dial shape for watches). Filterable attributes appear as shop filters.",
    model: "attributeDefinition",
    permission: "catalog",
    sortable: true,
    orderBy: [{ group: "asc" }, { sortOrder: "asc" }],
    searchFields: ["label", "key", "group"],
    filters: [{ name: "group", label: "Attribute set", options: GROUPS }],
    columns: [
      { name: "label", label: "Label" },
      { name: "group", label: "Attribute set", type: "badge" },
      { name: "type", label: "Type", type: "badge" },
      { name: "filterable", label: "Shop filter", type: "boolean" },
    ],
    fields: [
      { name: "group", label: "Attribute set", type: "select", options: GROUPS, required: true, width: "half" },
      { name: "label", label: "Label", type: "text", required: true, max: 60, width: "half" },
      { name: "key", label: "Key", type: "slug", from: "label", width: "half", help: "Internal name, letters only (e.g. plating)" },
      {
        name: "type",
        label: "Input type",
        type: "select",
        width: "half",
        default: "text",
        options: [
          { value: "text", label: "Short text" },
          { value: "textarea", label: "Long text" },
          { value: "select", label: "Choose one" },
          { value: "multiselect", label: "Choose many" },
          { value: "boolean", label: "Yes / No" },
          { value: "number", label: "Number" },
          { value: "date", label: "Date" },
        ],
      },
      { name: "options", label: "Choices", type: "tags", help: "For ‘Choose one/many’ — press Enter after each choice" },
      { name: "filterable", label: "Show as a filter on category pages", type: "boolean", width: "half" },
      { name: "required", label: "Required", type: "boolean", width: "half" },
    ],
  },
  {
    key: "variants",
    label: "Product Variants",
    singular: "Variant",
    description: "Sizes, shades and colours with their own stock. Add variants from the product form; adjust them quickly here.",
    model: "productVariant",
    permission: "catalog",
    canCreate: false,
    orderBy: [{ productId: "asc" }, { sortOrder: "asc" }],
    searchFields: ["sku", "size", "shade", "color"],
    include: { product: { select: { name: true } } },
    columns: [
      { name: "product.name", label: "Product", type: "relation" },
      { name: "sku", label: "SKU" },
      { name: "size", label: "Size" },
      { name: "shade", label: "Shade" },
      { name: "stock", label: "Stock", type: "count" },
      { name: "active", label: "Active", type: "boolean" },
    ],
    fields: [
      { name: "sku", label: "SKU", type: "text", required: true, max: 60, width: "half" },
      { name: "size", label: "Size", type: "text", max: 20, width: "third" },
      { name: "shade", label: "Shade", type: "text", max: 40, width: "third" },
      { name: "color", label: "Colour", type: "text", max: 40, width: "third" },
      { name: "price", label: "Price override (₹)", type: "money", width: "third", help: "Leave empty to use the product price" },
      { name: "mrp", label: "MRP override (₹)", type: "money", width: "third" },
      { name: "stock", label: "Stock", type: "number", min: 0, width: "third", required: true },
      { ...active, label: "Active" },
    ],
  },
  {
    key: "banners",
    label: "Hero Banners",
    singular: "Banner",
    description: "Slides in the homepage hero carousel. Upload separate desktop (wide) and mobile (tall) images for best results.",
    model: "banner",
    permission: "content",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["title", "subtitle"],
    columns: [
      { name: "desktopImage", label: "", type: "image" },
      { name: "title", label: "Title" },
      { name: "link", label: "Destination" },
      { name: "startsAt", label: "Starts", type: "date" },
      { name: "endsAt", label: "Ends", type: "date" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 80, width: "half" },
      { name: "subtitle", label: "Subtitle", type: "text", max: 160, width: "half" },
      { name: "buttonLabel", label: "Button label", type: "text", max: 30, width: "half" },
      { name: "link", label: "Destination link", type: "text", max: 300, width: "half", help: "e.g. /c/bags or /collections/perfect-gifts" },
      { name: "desktopImage", label: "Desktop image (1920×700)", type: "image", required: true, width: "half" },
      { name: "mobileImage", label: "Mobile image (900×1100)", type: "image", width: "half" },
      { name: "textColor", label: "Text colour", type: "select", options: [{ value: "light", label: "Light text (for dark images)" }, { value: "dark", label: "Dark text (for light images)" }], default: "light", width: "half" },
      active,
      ...schedule,
    ],
  },
  {
    key: "promos",
    label: "Promotional Offers",
    singular: "Offer message",
    description: "Messages in the rotating offer strip at the top of the homepage.",
    model: "promoMessage",
    permission: "marketing",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["text"],
    columns: [
      { name: "text", label: "Message" },
      { name: "link", label: "Link" },
      { name: "endsAt", label: "Ends", type: "date" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "text", label: "Message", type: "text", required: true, max: 140 },
      { name: "link", label: "Link (optional)", type: "text", max: 300, width: "half" },
      { name: "bgColor", label: "Background colour", type: "color", default: "#231C20", width: "third" },
      { name: "textColor", label: "Text colour", type: "color", default: "#FFFFFF", width: "third" },
      active,
      ...schedule,
    ],
  },
  {
    key: "collections",
    label: "Featured Collections",
    singular: "Collection",
    description: "Curated edits like ‘Everyday Essentials’ or ‘Perfect Gifts’. Pick products by hand or use an automatic rule.",
    model: "collection",
    permission: "marketing",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["title"],
    previewHref: "/collections/{slug}",
    include: { _count: { select: { products: true } } },
    columns: [
      { name: "image", label: "", type: "image" },
      { name: "title", label: "Title" },
      { name: "rule", label: "Products", type: "badge" },
      { name: "_count.products", label: "Picked", type: "count" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 60, width: "half" },
      { name: "slug", label: "Slug", type: "slug", from: "title", width: "half" },
      { name: "description", label: "Description", type: "textarea", max: 200 },
      { name: "image", label: "Cover image", type: "image", width: "half" },
      {
        name: "rule",
        label: "Which products?",
        type: "select",
        width: "half",
        default: "manual",
        options: [
          { value: "manual", label: "Hand-picked products (below)" },
          { value: "bestseller", label: "All best sellers" },
          { value: "new", label: "All new arrivals" },
          { value: "trending", label: "All trending" },
          { value: "featured", label: "All featured" },
        ],
      },
      { name: "productIds", label: "Hand-picked products", type: "multirelation", source: "products", help: "Order here is the order shown on the site" },
      active,
    ],
  },
  {
    key: "price-collections",
    label: "Price-based Collections",
    singular: "Price collection",
    description: "‘Under ₹199’ style tiles in Shop by budget.",
    model: "priceCollection",
    permission: "marketing",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["label"],
    previewHref: "/budget/{slug}",
    columns: [
      { name: "image", label: "", type: "image" },
      { name: "label", label: "Label" },
      { name: "minPrice", label: "From", type: "money" },
      { name: "maxPrice", label: "Up to", type: "money" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "label", label: "Label", type: "text", required: true, max: 40, width: "half" },
      { name: "slug", label: "Slug", type: "slug", from: "label", width: "half" },
      { name: "tagline", label: "Tagline", type: "text", max: 40, width: "half" },
      { name: "minPrice", label: "Minimum price (₹)", type: "money", default: 0, width: "third" },
      { name: "maxPrice", label: "Maximum price (₹)", type: "money", width: "third", help: "Empty = no upper limit" },
      { name: "image", label: "Image", type: "image", width: "half" },
      active,
    ],
  },
  {
    key: "coupons",
    label: "Coupons",
    singular: "Coupon",
    description: "Percentage, flat or free-delivery codes with minimum order, caps, dates and category/product targeting.",
    model: "coupon",
    permission: "marketing",
    orderBy: [{ createdAt: "desc" }],
    searchFields: ["code", "title"],
    columns: [
      { name: "code", label: "Code" },
      { name: "title", label: "Title" },
      { name: "type", label: "Type", type: "badge" },
      { name: "value", label: "Value", type: "count" },
      { name: "usedCount", label: "Used", type: "count" },
      { name: "endsAt", label: "Ends", type: "date" },
      { name: "active", label: "Active", type: "boolean" },
    ],
    fields: [
      { name: "code", label: "Code", type: "text", required: true, max: 30, width: "half", help: "Customers type this — capital letters and numbers" },
      { name: "title", label: "Title", type: "text", required: true, max: 80, width: "half" },
      { name: "description", label: "Description", type: "textarea", max: 300 },
      { name: "type", label: "Discount type", type: "select", width: "third", default: "PERCENT", options: [{ value: "PERCENT", label: "Percentage off" }, { value: "FIXED", label: "Flat ₹ off" }, { value: "FREE_SHIPPING", label: "Free delivery" }] },
      { name: "value", label: "Value (% or ₹)", type: "number", min: 0, width: "third", default: 10 },
      { name: "maxDiscount", label: "Max discount (₹)", type: "money", width: "third", help: "For % coupons" },
      { name: "minOrder", label: "Minimum order (₹)", type: "money", default: 0, width: "third" },
      { name: "usageLimit", label: "Total uses allowed", type: "number", width: "third", help: "Empty = unlimited" },
      { name: "perCustomerLimit", label: "Uses per customer", type: "number", width: "third", default: 1 },
      { name: "scope", label: "Applies to", type: "select", width: "third", default: "all", options: [{ value: "all", label: "Whole order" }, { value: "category", label: "Selected categories" }, { value: "product", label: "Selected products" }] },
      { name: "categoryIds", label: "Categories", type: "multirelation", source: "categories", help: "Used when ‘Applies to’ is Selected categories" },
      { name: "productIds", label: "Products", type: "multirelation", source: "products", help: "Used when ‘Applies to’ is Selected products" },
      { name: "firstOrderOnly", label: "First order only", type: "boolean", width: "third" },
      { name: "isPublic", label: "Show on Offers page", type: "boolean", default: true, width: "third" },
      { ...active, label: "Active" },
      ...schedule,
    ],
  },
  {
    key: "search-terms",
    label: "Search Management",
    singular: "Popular search",
    description: "Popular search suggestions shown when shoppers tap the search bar.",
    model: "searchTerm",
    permission: "marketing",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["term"],
    columns: [
      { name: "term", label: "Search term" },
      { name: "isPopular", label: "Shown", type: "boolean" },
    ],
    fields: [
      { name: "term", label: "Search term", type: "text", required: true, max: 40 },
      { name: "isPopular", label: "Show as popular search", type: "boolean", default: true },
    ],
  },
  {
    key: "delivery-zones",
    label: "Delivery Zones",
    singular: "Delivery zone",
    description: "PIN-code prefixes with delivery times and COD availability. The longest matching prefix wins (600 = Chennai beats 6 = Tamil Nadu).",
    model: "deliveryZone",
    permission: "settings",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["name", "pincodePrefix"],
    columns: [
      { name: "name", label: "Zone" },
      { name: "pincodePrefix", label: "PIN prefix" },
      { name: "deliveryDays", label: "Days", type: "count" },
      { name: "codAvailable", label: "COD", type: "boolean" },
      { name: "active", label: "Active", type: "boolean" },
    ],
    fields: [
      { name: "name", label: "Zone name", type: "text", required: true, max: 60, width: "half" },
      { name: "pincodePrefix", label: "PIN code prefix", type: "text", required: true, max: 6, width: "half", help: "1–6 digits, e.g. 6, 600, 641002" },
      { name: "deliveryDays", label: "Delivery days", type: "number", min: 1, default: 4, width: "third" },
      { name: "shippingFee", label: "Delivery fee override (₹)", type: "money", width: "third", help: "Empty = use the standard delivery fee" },
      { name: "codAvailable", label: "Cash on Delivery available", type: "boolean", default: true, width: "third" },
      { ...active, label: "Active" },
    ],
  },
  {
    key: "menu-header",
    label: "Navigation Menu",
    singular: "Menu link",
    description: "Links in the main navigation bar. Category links show their subcategories automatically.",
    model: "menuItem",
    permission: "content",
    where: { menu: "header", parentId: null },
    createDefaults: { menu: "header" },
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["label", "href"],
    columns: [
      { name: "label", label: "Label" },
      { name: "href", label: "Link" },
      { name: "highlight", label: "Highlighted", type: "boolean" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: menuFields("header"),
  },
  {
    key: "menu-footer",
    label: "Footer Links",
    singular: "Footer link",
    description: "Links in the three footer columns.",
    model: "menuItem",
    permission: "content",
    where: { menu: { startsWith: "footer" } },
    sortable: true,
    orderBy: [{ menu: "asc" }, { sortOrder: "asc" }],
    searchFields: ["label", "href"],
    filters: [{ name: "menu", label: "Column", options: [{ value: "footer-shop", label: "Shop" }, { value: "footer-help", label: "Help" }, { value: "footer-company", label: "SHE SHINES" }] }],
    columns: [
      { name: "label", label: "Label" },
      { name: "menu", label: "Column", type: "badge" },
      { name: "href", label: "Link" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "menu", label: "Footer column", type: "select", required: true, width: "half", default: "footer-shop", options: [{ value: "footer-shop", label: "Shop" }, { value: "footer-help", label: "Help" }, { value: "footer-company", label: "SHE SHINES" }] },
      ...menuFields("footer"),
    ],
  },
  {
    key: "faqs",
    label: "FAQs",
    singular: "FAQ",
    description: "Questions on the FAQs page (also added to Google rich results).",
    model: "faq",
    permission: "content",
    sortable: true,
    orderBy: [{ sortOrder: "asc" }],
    searchFields: ["question", "answer", "topic"],
    previewHref: "/faqs",
    columns: [
      { name: "question", label: "Question" },
      { name: "topic", label: "Topic", type: "badge" },
      { name: "active", label: "Visible", type: "boolean" },
    ],
    fields: [
      { name: "question", label: "Question", type: "text", required: true, max: 200 },
      { name: "answer", label: "Answer", type: "textarea", required: true, max: 2000 },
      { name: "topic", label: "Topic", type: "text", default: "General", max: 40, width: "half" },
      active,
    ],
  },
  {
    key: "reviews",
    label: "Reviews & Ratings",
    singular: "Review",
    description: "Approve or reject customer reviews. Demo reviews are labelled on the site and never sent to search engines.",
    model: "review",
    permission: "customers",
    canCreate: false,
    orderBy: [{ createdAt: "desc" }],
    searchFields: ["name", "body", "title"],
    include: { product: { select: { name: true } } },
    filters: [
      { name: "status", label: "Status", options: [{ value: "PENDING", label: "Pending" }, { value: "APPROVED", label: "Approved" }, { value: "REJECTED", label: "Rejected" }] },
    ],
    columns: [
      { name: "product.name", label: "Product", type: "relation" },
      { name: "rating", label: "★", type: "count" },
      { name: "body", label: "Review" },
      { name: "name", label: "By" },
      { name: "status", label: "Status", type: "badge" },
      { name: "isDemo", label: "Demo", type: "boolean" },
      { name: "createdAt", label: "Date", type: "date" },
    ],
    fields: [
      { name: "status", label: "Status", type: "select", width: "half", options: [{ value: "PENDING", label: "Pending" }, { value: "APPROVED", label: "Approved — show on site" }, { value: "REJECTED", label: "Rejected — hide" }] },
      { name: "rating", label: "Rating", type: "readonly", width: "half" },
      { name: "name", label: "Name", type: "readonly", width: "half" },
      { name: "verified", label: "Verified purchase", type: "readonly", width: "half" },
      { name: "title", label: "Title", type: "readonly" },
      { name: "body", label: "Review", type: "readonly" },
    ],
  },
  {
    key: "enquiries",
    label: "Bulk Enquiries",
    singular: "Enquiry",
    description: "Group and business enquiries from the website. Update the status as you follow up.",
    model: "bulkEnquiry",
    permission: "customers",
    canCreate: false,
    orderBy: [{ createdAt: "desc" }],
    searchFields: ["name", "mobile", "businessName", "requirements"],
    filters: [{ name: "status", label: "Status", options: ["NEW", "CONTACTED", "QUOTED", "CONVERTED", "CLOSED"].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })) }],
    columns: [
      { name: "name", label: "Name" },
      { name: "mobile", label: "Mobile" },
      { name: "businessName", label: "Business" },
      { name: "category", label: "Category" },
      { name: "quantity", label: "Qty" },
      { name: "status", label: "Status", type: "badge" },
      { name: "createdAt", label: "Received", type: "date" },
    ],
    fields: [
      { name: "status", label: "Status", type: "select", width: "half", options: ["NEW", "CONTACTED", "QUOTED", "CONVERTED", "CLOSED"].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })) },
      { name: "adminNote", label: "Internal notes", type: "textarea", max: 2000 },
      { name: "name", label: "Customer name", type: "readonly", width: "half" },
      { name: "mobile", label: "Mobile", type: "readonly", width: "half" },
      { name: "whatsapp", label: "WhatsApp", type: "readonly", width: "half" },
      { name: "businessName", label: "Business", type: "readonly", width: "half" },
      { name: "category", label: "Category", type: "readonly", width: "half" },
      { name: "quantity", label: "Quantity", type: "readonly", width: "half" },
      { name: "location", label: "Location", type: "readonly", width: "half" },
      { name: "requirements", label: "Requirements", type: "readonly" },
      { name: "additionalInfo", label: "Additional information", type: "readonly" },
    ],
  },
  {
    key: "messages",
    label: "Contact Messages",
    singular: "Message",
    description: "Messages sent from the contact form.",
    model: "contactMessage",
    permission: "customers",
    canCreate: false,
    orderBy: [{ createdAt: "desc" }],
    searchFields: ["name", "message", "phone", "email"],
    columns: [
      { name: "name", label: "Name" },
      { name: "phone", label: "Phone" },
      { name: "message", label: "Message" },
      { name: "handled", label: "Handled", type: "boolean" },
      { name: "createdAt", label: "Received", type: "date" },
    ],
    fields: [
      { name: "handled", label: "Mark as handled", type: "boolean" },
      { name: "name", label: "Name", type: "readonly", width: "half" },
      { name: "phone", label: "Phone", type: "readonly", width: "half" },
      { name: "email", label: "Email", type: "readonly", width: "half" },
      { name: "message", label: "Message", type: "readonly" },
    ],
  },
  {
    key: "admin-users",
    label: "Admin Users & Roles",
    singular: "Admin user",
    description: "People who can log in to this admin. Roles limit what each person can change.",
    model: "adminUser",
    permission: "users",
    orderBy: [{ createdAt: "asc" }],
    searchFields: ["name", "email"],
    columns: [
      { name: "name", label: "Name" },
      { name: "email", label: "Email" },
      { name: "role", label: "Role", type: "badge" },
      { name: "lastLoginAt", label: "Last login", type: "date" },
      { name: "active", label: "Active", type: "boolean" },
    ],
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 80, width: "half" },
      { name: "email", label: "Email", type: "text", required: true, max: 120, width: "half" },
      {
        name: "role",
        label: "Role",
        type: "select",
        width: "half",
        default: "EDITOR",
        options: [
          { value: "SUPER_ADMIN", label: "Owner — full access" },
          { value: "MANAGER", label: "Store manager — everything except admin users" },
          { value: "EDITOR", label: "Editor — catalogue, content & marketing" },
          { value: "SUPPORT", label: "Support — orders & customers" },
        ],
      },
      { name: "password", label: "Password", type: "password", width: "half", help: "At least 10 characters. Leave empty to keep the current password." },
      { name: "active", label: "Can log in", type: "boolean", default: true, width: "half" },
    ],
  },
];

export function getResource(key: string) {
  return RESOURCES.find((r) => r.key === key) || null;
}
