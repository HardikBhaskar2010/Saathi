import { ExplainRequest, MAX_IMAGE_BYTES } from "@/lib/schema";
import { getExplainer, ProviderError } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const maxDuration = 60;

// Simple in-memory token bucket per IP: fine for a demo, resets per server instance.
const buckets = new Map<string, { tokens: number; at: number }>();
const CAPACITY = 10;
const REFILL_PER_MS = 10 / 60_000; // 10 requests per minute

function allow(ip: string): boolean {
  const now = Date.now();
  const b = buckets.get(ip) ?? { tokens: CAPACITY, at: now };
  b.tokens = Math.min(CAPACITY, b.tokens + (now - b.at) * REFILL_PER_MS);
  b.at = now;
  if (b.tokens < 1) {
    buckets.set(ip, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(ip, b);
  return true;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip)) return json({ error: "busy" }, 429);

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_IMAGE_BYTES * 1.4) return json({ error: "too_large" }, 413);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const parsed = ExplainRequest.safeParse(body);
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  // base64 is ~4/3 of the raw size
  if ((parsed.data.image.length * 3) / 4 > MAX_IMAGE_BYTES) return json({ error: "too_large" }, 413);

  try {
    const explainer = await getExplainer();
    return json(await explainer.explain(parsed.data));
  } catch (error) {
    const status = error instanceof ProviderError ? error.status : 500;
    const code = error instanceof ProviderError ? (status === 429 ? "busy" : error.code) : "provider";
    console.error("explain failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: code, ...(code === "no_key" && { message: "AI key not configured" }),
      ...(code === "no_credit" && { message: "AI account has no credit left" }) }, status);
  }
}
