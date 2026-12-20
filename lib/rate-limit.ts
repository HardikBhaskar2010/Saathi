// Simple in-memory token bucket per IP: fine for a demo, resets per server instance.
const buckets = new Map<string, { tokens: number; at: number }>();
const CAPACITY = 10;
const REFILL_PER_MS = 10 / 60_000; // 10 requests per minute

export function allow(request: Request): boolean {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const b = buckets.get(ip) ?? { tokens: CAPACITY, at: now };
  b.tokens = Math.min(CAPACITY, b.tokens + (now - b.at) * REFILL_PER_MS);
  b.at = now;
  buckets.set(ip, b);
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}
