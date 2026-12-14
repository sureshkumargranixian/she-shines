"use client";
import { appFetch } from "@/lib/base-path";
import { useEffect } from "react";
import { trackView } from "./RecentlyViewed";

export function TrackView({ productId }: { productId: string }) {
  useEffect(() => {
    trackView(productId);
    appFetch(`/api/products/${productId}/view`, { method: "POST" }).catch(() => {});
  }, [productId]);
  return null;
}
