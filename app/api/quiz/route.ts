import { gradeAnswer, makeQuiz, ProviderError } from "@/lib/ai/provider";
import { allow } from "@/lib/rate-limit";
import { QuizRequest } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  if (!allow(request)) return json({ error: "busy" }, 429);
  if (Number(request.headers.get("content-length") ?? 0) > 64_000) return json({ error: "too_large" }, 413);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const parsed = QuizRequest.safeParse(body);
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  try {
    const { data, provider } = parsed.data.action === "make" ? await makeQuiz(parsed.data) : await gradeAnswer(parsed.data);
    // provider is for debugging only; the UI never shows it
    return json({ ...data, provider });
  } catch (error) {
    const status = error instanceof ProviderError ? error.status : 500;
    const code = error instanceof ProviderError ? (status === 429 ? "busy" : error.code) : "provider";
    console.error(`[ai] quiz ${parsed.data.action} failed:`, error instanceof Error ? error.message : "unknown");
    return json({ error: code }, status);
  }
}
