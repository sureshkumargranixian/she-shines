"use client";
/** Sends conversion events to GA4 / Meta Pixel when they are configured. Safe no-op otherwise. */
type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };
export function track(event: "add_to_cart" | "begin_checkout" | "purchase" | "add_to_wishlist" | "search", params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as W;
  w.gtag?.("event", event, params);
  const fbMap: Record<string, string> = { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase", add_to_wishlist: "AddToWishlist", search: "Search" };
  w.fbq?.("track", fbMap[event], params);
}
