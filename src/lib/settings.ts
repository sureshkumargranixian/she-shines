import { cache } from "react";
import { db } from "@/lib/db";

export const SETTING_DEFAULTS = {
  general: {
    storeName: "SHE SHINES",
    tagline: "Jewellery, bags, beauty & gifts — everyday shine, thoughtfully priced.",
    supportPhone: "+91 98765 43210",
    supportEmail: "care@sheshines.in",
    whatsapp: "919876543210",
    address: "SHE SHINES, Anna Nagar, Chennai, Tamil Nadu 600040",
    gstin: "",
    supportHours: "Mon–Sat, 10 am – 7 pm",
    whatsappButton: true,
  },
  header: {
    searchPlaceholder: "What are you looking for?",
    showLocationBar: true,
    sticky: true,
  },
  location: {
    enableGeolocation: true,
    promptText: "Select your location",
    serviceMessage: "We currently deliver across Tamil Nadu and selected cities in India.",
  },
  social: {
    instagram: "https://instagram.com/",
    facebook: "https://facebook.com/",
    youtube: "",
    instagramHandle: "@sheshines",
    instagramFeedEnabled: false,
    instagramPosts: "",
  },
  footer: {
    about: "SHE SHINES brings you imitation jewellery, footwear, bags, watches, beauty and gifts — curated for every day and every celebration.",
    copyright: "© {year} SHE SHINES. All rights reserved.",
    showPaymentIcons: true,
  },
  shipping: {
    flatFee: 49,
    freeShippingThreshold: 499,
    codEnabled: true,
    codFee: 29,
    codMaxOrder: 5000,
    defaultDeliveryDays: 6,
    expressEnabled: true,
    expressFee: 99,
    expressDaysSaved: 2,
    restrictToZones: false,
  },
  payments: {
    upi: true,
    card: true,
    netbanking: true,
    cod: true,
  },
  returns: {
    returnWindowDays: 7,
    cancellableStatuses: ["PENDING", "CONFIRMED", "PROCESSING"],
  },
  seo: {
    titleTemplate: "%s | SHE SHINES",
    defaultTitle: "SHE SHINES — Jewellery, Bags, Beauty & Gifts for Women",
    defaultDescription:
      "Shop imitation jewellery, slippers, bags, wallets, watches, makeup and gifts online at SHE SHINES. Fast delivery across Tamil Nadu. COD available.",
    ogImage: "/images/demo/jewellery-pile-wide.webp",
    googleVerification: "",
  },
  analytics: {
    ga4Id: "",
    metaPixelId: "",
  },
  notifications: {
    adminEmail: "",
    orderSms: true,
    orderEmail: true,
    lowStockAlerts: true,
  },
  search: {
    showPopular: true,
    showRecent: true,
  },
  tax: {
    gstin: "",
    legalName: "",
    /** State the store ships from — decides CGST+SGST (same state) or IGST (other states). */
    storeState: "Tamil Nadu",
    /** Used when neither the product nor its category has a rate. */
    defaultGstRate: 18,
    /** Shipping/COD charges follow the main item's GST rate (composite supply). Turn off to use chargesGstRate. */
    chargesFollowItems: true,
    chargesGstRate: 18,
    /** How new products ask for the price in admin. */
    newProductsPriceIncludesGst: true,
    showGstOnProductPage: true,
  },
  urgency: {
    showLowStock: true,
    lowStockAt: 5,
    showSellingFast: true,
    sellingFastMinSold: 5,
    sellingFastDays: 7,
    showRecentSales: true,
    showOfferCountdown: true,
  },
};

export type Settings = typeof SETTING_DEFAULTS;
export type SettingKey = keyof Settings;

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.setting.findMany();
  const out = structuredClone(SETTING_DEFAULTS) as Settings;
  for (const row of rows) {
    const key = row.key as SettingKey;
    if (key in out && row.value && typeof row.value === "object") {
      (out as Record<string, unknown>)[key] = { ...(out[key] as object), ...(row.value as object) };
    }
  }
  return out;
});
