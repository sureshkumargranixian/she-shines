import type { NextConfig } from "next";

// Optional sub-path, e.g. "/sheshines" to serve the store at https://example.com/sheshines.
// Compiled in at build time: rebuild after changing it.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

const s3Host = (() => {
  try {
    return process.env.S3_PUBLIC_URL ? new URL(process.env.S3_PUBLIC_URL).hostname : null;
  } catch {
    return null;
  }
})();

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com https://www.googletagmanager.com https://connect.facebook.net https://www.instagram.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.razorpay.com https://www.facebook.com https://www.google-analytics.com${s3Host ? ` https://${s3Host}` : ""}`,
  "font-src 'self' data:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://api.bigdatacloud.net https://www.google-analytics.com https://*.google-analytics.com https://connect.facebook.net",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com https://www.instagram.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(basePath ? { basePath } : {}),
  // pdfkit reads its built-in font metrics from disk at runtime, so load it with Node's require.
  serverExternalPackages: ["pdfkit"],
  // Invoice PDF fonts are read with fs; make sure they ship with the server build.
  outputFileTracingIncludes: { "/api/**/invoice*": ["./assets/fonts/**"] },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75, 85],
    localPatterns: [{ pathname: `${basePath}/images/**` }, { pathname: `${basePath}/media/**` }],
    remotePatterns: s3Host ? [{ protocol: "https", hostname: s3Host }] : [],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")" },
        ],
      },
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
    ];
  },
};

export default nextConfig;
