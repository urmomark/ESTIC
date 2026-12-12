/**
 * Lihtne mälupõhine päringute piiraja (fikseeritud aken).
 * Sobib ühe protsessiga paigalduseks. Mitme serveri korral kasuta lisaks
 * pöördproksi (nt nginx limit_req) või jagatud salvestit.
 * IP-aadresse ei salvestata püsivalt ega logita.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 50_000) sweep(now);
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

function sweep(now: number) {
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

export function _resetRateLimits() {
  buckets.clear();
}
