/**
 * Fixed-window in-memory rate limiter. Suitable for a single Node instance.
 * For multi-instance deployments, back this with Redis (e.g. Upstash) — the
 * interface stays the same. OTP limits are additionally enforced in the DB.
 */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 50_000) {
      for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    }
    return { allowed: true, remaining: limit - 1 };
  }
  b.count++;
  return { allowed: b.count <= limit, remaining: Math.max(0, limit - b.count), retryAfter: Math.ceil((b.reset - now) / 1000) };
}
