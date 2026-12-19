import type { ExplainRequest, ExplainResult } from "../schema";

export interface Explainer {
  explain(req: ExplainRequest): Promise<ExplainResult>;
}

export class ProviderError extends Error {
  constructor(
    public status: 429 | 500 | 503,
    message: string,
    public code: "busy" | "provider" | "no_key" | "no_credit" = "provider",
  ) {
    super(message);
  }
}

export async function getExplainer(): Promise<Explainer> {
  if (process.env.MOCK_AI === "1") return (await import("./mock")).mock;
  // AI_PROVIDER wins; otherwise use Groq when it is the only key set (the free option).
  const explicit = process.env.AI_PROVIDER;
  const name =
    explicit === "groq" || explicit === "openrouter"
      ? explicit
      : process.env.GROQ_API_KEY && !process.env.OPENROUTER_API_KEY
        ? "groq"
        : "openrouter";
  return (await import("./openai-compatible")).openAICompatible(name);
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
