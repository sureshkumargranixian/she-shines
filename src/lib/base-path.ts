/**
 * Optional sub-path the whole site runs under, e.g. "/sheshines" for
 * https://example.com/sheshines. Set NEXT_PUBLIC_BASE_PATH at build time
 * (it is compiled into the browser code); leave it empty to run at the domain root.
 *
 * <Link>, router.push and redirect() add it automatically. Anything else that
 * points at our own server (fetch, <a href>, <img src>, next/image src,
 * window.location) must go through withBase().
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

/** Prefix a root-relative path ("/api/cart") with the base path. Leaves full URLs, data: and already-prefixed paths alone. */
export function withBase(path: string): string {
  if (!BASE_PATH || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === BASE_PATH || path.startsWith(BASE_PATH + "/") || path.startsWith(BASE_PATH + "?")) return path;
  return BASE_PATH + path;
}

/** fetch() for our own API: adds the base path to root-relative URLs. */
export function appFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(withBase(input), init);
}
