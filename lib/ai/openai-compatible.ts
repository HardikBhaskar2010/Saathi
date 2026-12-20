// One OpenAI-compatible chat-completions client for Groq and OpenRouter.
// Configured only through env vars: GROQ_API_KEY / OPENROUTER_API_KEY, optional GROQ_MODEL / OPENROUTER_MODEL / AI_MODEL.
import { z } from "zod";
import { ProviderError } from "./provider";

export type Name = "openrouter" | "groq";
export const NAMES: Name[] = ["groq", "openrouter"];

const CONFIG: Record<Name, { baseUrl: string; keyVar: string; modelVar: string; defaultModel: string; maxTokens: number }> = {
  // Defaults checked against each provider's live model list on 19 Dec 2026 (see specs/06-handover.md).
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", keyVar: "OPENROUTER_API_KEY", modelVar: "OPENROUTER_MODEL", defaultModel: "google/gemini-3.5-flash-lite", maxTokens: 6000 },
  // Groq free tier: 8000 tokens/min and max_tokens counts toward it, so keep it modest (about 2 photos/min).
  groq: { baseUrl: "https://api.groq.com/openai/v1", keyVar: "GROQ_API_KEY", modelVar: "GROQ_MODEL", defaultModel: "qwen/qwen3.8-27b", maxTokens: 3000 },
};

export const hasKey = (name: Name) => Boolean(process.env[CONFIG[name].keyVar]);

export function modelFor(name: Name, primary: boolean): string {
  const cfg = CONFIG[name];
  // AI_MODEL (the older single-provider setting) applies only to the first provider in the chain.
  return process.env[cfg.modelVar] || (primary && process.env.AI_MODEL) || cfg.defaultModel;
}

type Content = string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;

export interface JsonTask<T> {
  system: string;
  /** Builds the user message; nudge is set on the repair retry. */
  user: (nudge?: string) => Content;
  schema: z.ZodType<T>;
  schemaName: string;
  maxTokens?: number;
}

export interface CallOptions {
  primary: boolean;
  /** Longest retry-after (seconds) worth waiting for before giving up on this provider. */
  maxWaitS: number;
  /** Per-request timeout in ms. */
  timeoutMs: number;
}

type Format = "json_schema" | "json_object";

/** One provider, one task: strict JSON schema → JSON mode fallback → one repair retry, zod-validated. */
export async function completeJson<T>(name: Name, task: JsonTask<T>, opts: CallOptions): Promise<T> {
  const cfg = CONFIG[name];
  const key = process.env[cfg.keyVar];
  if (!key) throw new ProviderError(503, `${cfg.keyVar} not set`, "no_key");
  const model = modelFor(name, opts.primary);
  // strict-mode friendly: zod already sets required + additionalProperties:false; drop the $schema key some providers reject
  const schema: Record<string, unknown> = { ...z.toJSONSchema(task.schema) };
  delete schema.$schema;

  let format: Format = "json_schema";
  let nudge: string | undefined;
  let waited = false;
  // Up to 4 attempts: rate limit → wait once (if short); schema unsupported → JSON mode; invalid JSON → one repair retry.
  for (let attempt = 0; attempt < 4; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${key}`,
          ...(name === "openrouter" && {
            "HTTP-Referer": process.env.APP_URL || "https://saathi-swart-eight.vercel.app",
            "X-Title": "Saathi",
          }),
        },
        body: JSON.stringify({
          model,
          max_tokens: Math.min(task.maxTokens ?? cfg.maxTokens, cfg.maxTokens),
          temperature: 0.2,
          response_format:
            format === "json_schema"
              ? { type: "json_schema", json_schema: { name: task.schemaName, strict: true, schema } }
              : { type: "json_object" },
          messages: [
            { role: "system", content: task.system },
            { role: "user", content: task.user(nudge) },
          ],
        }),
        signal: AbortSignal.timeout(opts.timeoutMs),
      });
    } catch {
      throw new ProviderError(500, `${name} request failed or timed out`);
    }
    if (res.status === 429) {
      // Free tiers reset per minute: wait once if the provider says it's soon, else hand over to the next provider.
      const after = Number(res.headers.get("retry-after")) || 0;
      if (!waited && after > 0 && after <= opts.maxWaitS) {
        waited = true;
        await new Promise((r) => setTimeout(r, after * 1000));
        continue;
      }
      throw new ProviderError(429, `${name} rate limited (retry-after ${after || "?"}s)`, "busy", after || undefined);
    }
    if (res.status === 401 || res.status === 403) throw new ProviderError(503, `${name} rejected the key`, "no_key");
    if (res.status === 402) throw new ProviderError(503, `${name} account has no credit`, "no_credit");
    if (!res.ok) {
      // Some models reject json_schema: fall back to plain JSON mode once.
      if (res.status === 400 && format === "json_schema") {
        format = "json_object";
        continue;
      }
      throw new ProviderError(500, `${name} ${res.status}`);
    }
    const data = await res.json().catch(() => null);
    const choice = data?.choices?.[0];
    const parsed = task.schema.safeParse(extractJson(choice?.message?.content ?? ""));
    if (parsed.success) return parsed.data;
    if (choice?.finish_reason === "length") throw new ProviderError(500, `${name} output truncated`);
    nudge = "Your previous reply was not valid JSON for the required keys. Reply again with only the JSON object.";
  }
  throw new ProviderError(500, `${name} returned invalid JSON twice`);
}

/** Pull the JSON object out of a reply that may include <think> blocks or ```json fences. */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}
