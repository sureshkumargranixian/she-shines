import type { Permission } from "./permissions";

export type NavItem = { label: string; href: string; icon: string; permission: Permission };
export type NavGroup = { label: string; items: NavItem[] };

/** Every admin section, grouped the way a store owner thinks about them. */
export const ADMIN_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", icon: "LayoutDashboard", permission: "dashboard" },
      { label: "Reports", href: "/admin/reports", icon: "BarChart3", permission: "reports" },
      { label: "Notifications", href: "/admin/notifications", icon: "Bell", permission: "dashboard" },
    ],
  },
  {
    label: "Sales",
    items: [
      { label: "Orders", href: "/admin/orders", icon: "ShoppingBag", permission: "orders" },
      { label: "Returns", href: "/admin/returns", icon: "Undo2", permission: "orders" },
      { label: "Payments", href: "/admin/payments", icon: "CreditCard", permission: "orders" },
      { label: "Customers", href: "/admin/customers", icon: "Users", permission: "customers" },
      { label: "Bulk Enquiries", href: "/admin/r/enquiries", icon: "Building2", permission: "customers" },
      { label: "Contact Messages", href: "/admin/r/messages", icon: "Mail", permission: "customers" },
      { label: "Reviews & Ratings", href: "/admin/r/reviews", icon: "Star", permission: "customers" },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { label: "Products", href: "/admin/products", icon: "Package", permission: "catalog" },
      { label: "Inventory", href: "/admin/inventory", icon: "Boxes", permission: "catalog" },
      { label: "Categories", href: "/admin/r/categories", icon: "FolderTree", permission: "catalog" },
      { label: "Subcategories", href: "/admin/r/subcategories", icon: "Folder", permission: "catalog" },
      { label: "Brands", href: "/admin/r/brands", icon: "BadgeCheck", permission: "catalog" },
      { label: "Product Variants", href: "/admin/r/variants", icon: "Layers", permission: "catalog" },
      { label: "Product Attributes", href: "/admin/r/attributes", icon: "SlidersHorizontal", permission: "catalog" },
    ],
  },
  {
    label: "Website",
    items: [
      { label: "Home Page Builder", href: "/admin/home-builder", icon: "LayoutTemplate", permission: "content" },
      { label: "Hero Banners", href: "/admin/r/banners", icon: "GalleryHorizontal", permission: "content" },
      { label: "Header Management", href: "/admin/settings/header", icon: "PanelTop", permission: "content" },
      { label: "Navigation Menu", href: "/admin/r/menu-header", icon: "Menu", permission: "content" },
      { label: "Footer Management", href: "/admin/settings/footer", icon: "PanelBottom", permission: "content" },
      { label: "Footer Links", href: "/admin/r/menu-footer", icon: "Link", permission: "content" },
      { label: "Website Pages", href: "/admin/pages", icon: "FileText", permission: "content" },
      { label: "FAQs", href: "/admin/r/faqs", icon: "HelpCircle", permission: "content" },
      { label: "Social Media", href: "/admin/settings/social", icon: "Camera", permission: "content" },
    ],
  },
  {
    label: "Marketing",
    items: [
      { label: "Promotional Offers", href: "/admin/r/promos", icon: "Megaphone", permission: "marketing" },
      { label: "Coupons", href: "/admin/r/coupons", icon: "TicketPercent", permission: "marketing" },
      { label: "Featured Collections", href: "/admin/r/collections", icon: "Sparkles", permission: "marketing" },
      { label: "Price-based Collections", href: "/admin/r/price-collections", icon: "IndianRupee", permission: "marketing" },
      { label: "Urgency & Badges", href: "/admin/settings/urgency", icon: "Flame", permission: "marketing" },
      { label: "Search Management", href: "/admin/r/search-terms", icon: "Search", permission: "marketing" },
      { label: "Wishlist Analytics", href: "/admin/wishlist", icon: "Heart", permission: "marketing" },
      { label: "SEO Management", href: "/admin/settings/seo", icon: "Globe", permission: "settings" },
    ],
  },
  {
    label: "Settings",
    items: [
      { label: "Company & Billing", href: "/admin/company", icon: "Building2", permission: "settings" },
      { label: "General Settings", href: "/admin/settings/general", icon: "Settings", permission: "settings" },
      { label: "Shipping Settings", href: "/admin/settings/shipping", icon: "Truck", permission: "settings" },
      { label: "Location Settings", href: "/admin/settings/location", icon: "MapPin", permission: "settings" },
      { label: "Delivery Zones", href: "/admin/r/delivery-zones", icon: "Map", permission: "settings" },
      { label: "Payment Methods", href: "/admin/settings/payments", icon: "Wallet", permission: "settings" },
      { label: "Tax & GST", href: "/admin/settings/tax", icon: "Receipt", permission: "settings" },
      { label: "Returns Policy Rules", href: "/admin/settings/returns", icon: "RotateCcw", permission: "settings" },
      { label: "Search Settings", href: "/admin/settings/search", icon: "ScanSearch", permission: "marketing" },
      { label: "Notification Settings", href: "/admin/settings/notifications", icon: "BellRing", permission: "settings" },
      { label: "Analytics & Tracking", href: "/admin/settings/analytics", icon: "Activity", permission: "settings" },
      { label: "Admin Users & Roles", href: "/admin/r/admin-users", icon: "ShieldCheck", permission: "users" },
      { label: "Activity Log", href: "/admin/activity", icon: "History", permission: "users" },
    ],
  },
];
