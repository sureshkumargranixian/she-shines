import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { withBase } from "@/lib/base-path";

// Under a sub-path this file is served at /sheshines/robots.txt, which search engines don't read:
// copy these lines into the main site's /robots.txt (see README, "Running under a sub-path").
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: withBase("/"), disallow: ["/admin", "/api/", "/account", "/cart", "/checkout", "/login", "/order/", "/search", "/wishlist"].map(withBase) }],
    sitemap: `${env.appUrl}/sitemap.xml`,
  };
}
