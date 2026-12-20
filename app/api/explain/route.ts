import { ExplainRequest, MAX_IMAGE_BYTES } from "@/lib/schema";
import { explain, ProviderError } from "@/lib/ai/provider";
import { allow } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  if (!allow(request)) return json({ error: "busy" }, 429);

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
    const { data, provider } = await explain(parsed.data);
    // provider is for debugging (Network tab / logs); the UI never shows it
    return json({ ...data, provider });
  } catch (error) {
    const status = error instanceof ProviderError ? error.status : 500;
    const code = error instanceof ProviderError ? (status === 429 ? "busy" : error.code) : "provider";
    console.error("[ai] explain failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: code, ...(code === "no_key" && { message: "AI key not configured" }),
      ...(code === "no_credit" && { message: "AI account has no credit left" }) }, status);
  }
}
