import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge guard:
 *  - CSRF: state-changing /api requests must come from our own origin
 *    (cookies are also SameSite=Lax). Payment webhooks are exempt (signature-verified).
 *  - Admin pages: quick redirect to login when no admin cookie (full check happens server-side).
 */
const appHost = (() => {
  try {
    return process.env.APP_URL ? new URL(process.env.APP_URL).host : "";
  } catch {
    return "";
  }
})();

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(method) && !pathname.startsWith("/api/payments/razorpay/webhook")) {
    const origin = req.headers.get("origin");
    // Our own hosts: the one the request came to, and the public site address
    // (when the store sits behind another site's proxy, e.g. example.com/sheshines).
    const hosts = [req.headers.get("x-forwarded-host"), req.headers.get("host"), appHost].filter(Boolean);
    if (origin) {
      let originHost = "";
      try {
        originHost = new URL(origin).host;
      } catch {}
      if (!hosts.includes(originHost)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
    } else if (req.headers.get("sec-fetch-site") === "cross-site") {
      return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
    }
  }

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login") && !req.cookies.get("ss_admin")) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*", "/admin/:path*"] };
