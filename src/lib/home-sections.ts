
export type SectionType =
  | "promo-strip"
  | "hero"
  | "category-circles"
  | "featured-categories"
  | "product-rail"
  | "recently-viewed"
  | "collections"
  | "budget"
  | "promo-banner"
  | "bulk-order"
  | "trust"
  | "social";

export type HomeSection = {
  id: string;
  type: SectionType;
  enabled: boolean;
  title?: string;
  subtitle?: string;
  config: Record<string, unknown>;
};

export type HomeLayout = { sections: HomeSection[] };

export const SECTION_LIBRARY: { type: SectionType; label: string; description: string; defaults: Omit<HomeSection, "id" | "type" | "enabled"> }[] = [
  { type: "promo-strip", label: "Offer strip", description: "Rotating offer messages (managed in Promotional Offers)", defaults: { config: {} } },
  { type: "hero", label: "Hero banner carousel", description: "Sliding banners (managed in Hero Banners)", defaults: { config: { interval: 5 } } },
  { type: "category-circles", label: "Category circles", description: "Scrollable round category shortcuts", defaults: { config: {} } },
  { type: "featured-categories", label: "Featured categories", description: "Category image cards", defaults: { title: "Shop by category", subtitle: "", config: { limit: 8, buttonLabel: "Shop now" } } },
  { type: "product-rail", label: "Product row", description: "Best sellers, new arrivals, trending, a category or hand-picked products", defaults: { title: "Best sellers", config: { source: "bestseller", limit: 10, productIds: [], categoryId: "", viewAllLink: "/products?sort=popular" } } },
  { type: "recently-viewed", label: "Recently viewed", description: "Products the shopper looked at (stored on their device)", defaults: { title: "Recently viewed", config: {} } },
  { type: "collections", label: "Special collections", description: "Curated collection tiles (managed in Featured Collections)", defaults: { title: "Curated for you", config: { collectionIds: [] } } },
  { type: "budget", label: "Shop by budget", description: "Price-based tiles (managed in Price-based Collections)", defaults: { title: "Shop by budget", config: {} } },
  { type: "promo-banner", label: "Image banner", description: "A single wide promotional image with a button", defaults: { title: "Festive gifting, sorted", subtitle: "", config: { image: "", mobileImage: "", buttonLabel: "Shop now", link: "/" } } },
  { type: "bulk-order", label: "Bulk order banner", description: "Enquiry banner for groups and businesses", defaults: { title: "Shopping for a group or business?", subtitle: "", config: { buttonLabel: "ENQUIRE NOW", image: "" } } },
  { type: "trust", label: "Trust badges", description: "Delivery, returns and payment promises", defaults: { config: { items: [] } } },
  { type: "social", label: "Social media", description: "Instagram & Facebook links (set in Social Media)", defaults: { title: "Follow the shine", config: {} } },
];

