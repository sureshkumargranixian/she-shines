"use client";
import { useEffect } from "react";
import { trackView } from "./RecentlyViewed";

export function TrackView({ productId }: { productId: string }) {
  useEffect(() => {
    trackView(productId);
    fetch(`/api/products/${productId}/view`, { method: "POST" }).catch(() => {});
  }, [productId]);
  return null;
}
