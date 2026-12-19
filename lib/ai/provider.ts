import type { ExplainRequest, ExplainResult } from "../schema";

export interface Explainer {
  explain(req: ExplainRequest): Promise<ExplainResult>;
}

export class ProviderError extends Error {
  constructor(
    public status: 429 | 500 | 503,
    message: string,
  ) {
    super(message);
  }
}

export async function getExplainer(): Promise<Explainer> {
  if (process.env.AI_PROVIDER === "gemini") {
    return (await import("./gemini")).gemini;
  }
  return (await import("./claude")).claude;
}

/** The user-turn text: the follow-up question with recent history, or the first-look instruction. */
export function userText(req: ExplainRequest): string {
  if (!req.question) return "Look at this page and explain it to me.";
  const history = (req.history ?? [])
    .map((t) => `${t.role === "user" ? "Student" : "Saathi"}: ${t.text}`)
    .join("\n");
  return `${history ? `Our conversation so far:\n${history}\n\n` : ""}My follow-up question about this same image: ${req.question}`;
}
