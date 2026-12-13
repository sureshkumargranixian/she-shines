"use client";

import { useEffect } from "react";

/** Brings the page to the top on mount — used after client-side redirects such as order placement. */
export function ScrollToTop() {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  return null;
}
