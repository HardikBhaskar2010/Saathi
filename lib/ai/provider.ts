import { localGrade } from "../quiz";
import { ExplainResult, Grade, Quiz, type ExplainRequest, type QuizGradeRequest, type QuizQuestion } from "../schema";
import { gradePrompt, quizPrompt, systemPrompt } from "./prompts";
import type { z } from "zod";

export class ProviderError extends Error {
  constructor(
    public status: 429 | 500 | 503,
    message: string,
    public code: "busy" | "provider" | "no_key" | "no_credit" = "provider",
    /** Seconds until a rate-limited provider expects to accept requests again. */
    public retryAfter?: number,
  ) {
    super(message);
  }
}

export const mockEnabled = () => process.env.MOCK_AI === "1";

// ---------- the provider chain ----------
// Order: AI_FALLBACK_ORDER (e.g. "groq,openrouter"), else AI_PROVIDER first, else Groq then OpenRouter.
// Only providers with a key set take part, so with just GROQ_API_KEY this is Groq alone.

type Name = import("./openai-compatible").Name;

// Per server instance: skip a provider that just said "slow down" or "no credit" instead of paying its latency again.
const coolUntil = new Map<Name, number>();
const BUDGET_MS = 55_000; // the route's maxDuration is 60 s; the client gives up at 58 s

async function providerOrder(): Promise<Name[]> {
  const { NAMES, hasKey } = await import("./openai-compatible");
  const valid = (s: string): s is Name => (NAMES as string[]).includes(s);
  const listed = (process.env.AI_FALLBACK_ORDER ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(valid);
  const first = process.env.AI_PROVIDER?.trim().toLowerCase() ?? "";
  const order = listed.length ? listed : valid(first) ? [first, ...NAMES.filter((n) => n !== first)] : NAMES;
  return [...new Set(order)].filter(hasKey);
}

/**
 * Run one JSON task down the chain: the first provider that answers wins.
 * Falls through on rate limits, timeouts, 5xx, bad JSON, missing credit or a rejected key.
 */
export async function runChain<T>(
  label: string,
  makeTask: () => import("./openai-compatible").JsonTask<T>,
): Promise<{ data: T; provider: string }> {
  const { completeJson } = await import("./openai-compatible");
  const order = await providerOrder();
  if (!order.length) throw new ProviderError(503, "no AI key set", "no_key");
  const start = Date.now();
  const left = () => BUDGET_MS - (Date.now() - start);
  const now = Date.now();
  // Providers in a cool-down go to the back of the queue rather than being dropped.
  const queue = [...order.filter((n) => (coolUntil.get(n) ?? 0) <= now), ...order.filter((n) => (coolUntil.get(n) ?? 0) > now)];
  const failures: { name: Name; err: ProviderError }[] = [];

  const attempt = async (name: Name, isLast: boolean, maxWaitS: number) => {
    // Leave the fallback enough time: the first provider gets 25 s when another one is waiting behind it.
    const timeoutMs = Math.max(5_000, Math.min(isLast ? left() - 1_000 : 25_000, left() - 1_000));
    const data = await completeJson(name, makeTask(), { primary: name === order[0], maxWaitS, timeoutMs });
    coolUntil.delete(name);
    console.info(`[ai] ${label} answered by ${name} in ${Date.now() - start} ms${failures.length ? ` after ${failures.map((f) => `${f.name}: ${f.err.message}`).join("; ")}` : ""}`);
    return { data, provider: name };
  };

  for (let i = 0; i < queue.length; i++) {
    const name = queue[i];
    const isLast = i === queue.length - 1;
    if (left() < 6_000) break;
    try {
      // With a fallback behind it, don't make the student wait more than ~5 s for a rate limit to clear.
      return await attempt(name, isLast, isLast ? 20 : 5);
    } catch (e) {
      const err = e instanceof ProviderError ? e : new ProviderError(500, e instanceof Error ? e.message : "unknown");
      failures.push({ name, err });
      if (err.code === "no_credit" || err.code === "no_key") coolUntil.set(name, Date.now() + 10 * 60_000);
      else if (err.retryAfter) coolUntil.set(name, Date.now() + err.retryAfter * 1000);
    }
  }

  // Everyone failed. If a provider was only rate-limited for a short while, wait for it once.
  const soon = failures
    .filter((f) => f.err.code === "busy" && f.err.retryAfter && f.err.retryAfter * 1000 < left() - 8_000 && f.err.retryAfter <= 20)
    .sort((a, b) => a.err.retryAfter! - b.err.retryAfter!)[0];
  if (soon) {
    await new Promise((r) => setTimeout(r, soon.err.retryAfter! * 1000));
    try {
      return await attempt(soon.name, true, 0);
    } catch (e) {
      if (e instanceof ProviderError) failures.push({ name: soon.name, err: e });
    }
  }

  console.error(`[ai] ${label} failed on every provider: ${failures.map((f) => `${f.name}: ${f.err.message}`).join("; ")}`);
  // Report what the student should hear: "busy" beats a fallback's missing credit.
  const busy = failures.find((f) => f.err.code === "busy");
  throw busy?.err ?? failures[0]?.err ?? new ProviderError(500, "AI unavailable");
}

// ---------- explain ----------

const FIELDS_HINT =
  "Return ONLY one JSON object, no markdown fences, with exactly these keys: quality {ok, issue, guidance}, contentType, title, summary, explanation, keyTerms [{term, meaning}], answer. issue is one of none, blurry, dark, cropped, no_content, glare. contentType is one of text, diagram, graph, table, math, mixed, other.";

export async function explain(req: ExplainRequest): Promise<{ data: ExplainResult; provider: string }> {
  if (mockEnabled()) return { data: await (await import("./mock")).mockExplain(req), provider: "mock" };
  return runChain("explain", () => ({
    system: `${systemPrompt(req.lang, req.detail)}\n\n${FIELDS_HINT}`,
    user: (nudge) => [
      { type: "image_url", image_url: { url: `data:image/jpeg;base64,${req.image}` } },
      { type: "text", text: userText(req) + (nudge ? `\n\n${nudge}` : "") },
    ],
    schema: ExplainResult,
    schemaName: "saathi_explanation",
  }));
}

/** The user-turn text: the follow-up question with recent history, or the first-look instruction. */
export function userText(req: ExplainRequest): string {
  if (!req.question) return "Look at this page and explain it to me.";
  const history = (req.history ?? [])
    .map((t) => `${t.role === "user" ? "Student" : "Saathi"}: ${t.text}`)
    .join("\n");
  const answerLang = { en: "English", hi: "Hindi (Devanagari)", mr: "Marathi (Devanagari)" }[req.lang];
  return `${history ? `Our conversation so far:\n${history}\n\n` : ""}My follow-up question about this same image: ${req.question}\n\nWrite the answer in ${answerLang}, even if my question is in another language.`;
}

// ---------- Quiz me ----------
// Text only (no image) and small outputs: a whole quiz costs one call to make plus at most one per answer.

const QUIZ_HINT =
  'Return ONLY one JSON object, no markdown fences: {"questions": [{"question": "...", "keyPoints": ["..."], "modelAnswer": "..."}]} with exactly 3 questions.';
const GRADE_HINT = 'Return ONLY one JSON object, no markdown fences: {"verdict": "correct" | "almost" | "wrong", "feedback": "..."}.';

export async function makeQuiz(req: z.infer<typeof import("../schema").QuizMakeRequest>): Promise<{ data: { questions: QuizQuestion[] }; provider: string }> {
  if (mockEnabled()) return { data: await (await import("./mock")).mockQuiz(req.lang), provider: "mock" };
  const material = [
    `Title: ${req.title}`,
    `Summary: ${req.summary}`,
    `Explanation:\n${req.explanation}`,
    req.keyTerms.length ? `Key terms:\n${req.keyTerms.map((k) => `${k.term}: ${k.meaning}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
  const out = await runChain("quiz", () => ({
    system: `${quizPrompt(req.lang)}\n\n${QUIZ_HINT}`,
    user: (nudge) => `Here is the explanation the student heard:\n\n${material}${nudge ? `\n\n${nudge}` : ""}`,
    schema: Quiz,
    schemaName: "saathi_quiz",
    maxTokens: 2000,
  }));
  const questions = out.data.questions.filter((q) => q.question.trim()).slice(0, 3);
  if (!questions.length) throw new ProviderError(500, "quiz had no questions");
  return { data: { questions }, provider: out.provider };
}

export async function gradeAnswer(req: QuizGradeRequest): Promise<{ data: Grade; provider: string }> {
  const local = localGrade(req);
  if (local) return { data: local, provider: "local" };
  if (mockEnabled()) return { data: (await import("./mock")).mockGrade(req), provider: "mock" };
  return runChain("grade", () => ({
    system: `${gradePrompt(req.lang)}\n\n${GRADE_HINT}`,
    user: (nudge) =>
      `Question: ${req.question}\nKey points: ${req.keyPoints.join("; ")}\nModel answer: ${req.modelAnswer}\nStudent's answer: ${req.answer}${nudge ? `\n\n${nudge}` : ""}`,
    schema: Grade,
    schemaName: "saathi_grade",
    maxTokens: 1000, // Qwen on Groq may think first; too small a cap truncates the JSON
  }));
}
