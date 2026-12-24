import "server-only";

/**
 * Fixed-window limiter, in memory. Enough for a local or single-instance
 * deployment; use a shared store if you run several instances.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (key: string, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } => {
    if (hits.size > 5_000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return { ok: true };
    }
    if (entry.count >= limit) return { ok: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
    entry.count++;
    return { ok: true };
  };
}
