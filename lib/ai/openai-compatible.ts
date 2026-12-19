// One OpenAI-compatible chat-completions provider for OpenRouter (default) and Groq.
// Configured only through env vars: AI_PROVIDER, OPENROUTER_API_KEY / GROQ_API_KEY, AI_MODEL.
import { z } from "zod";
import { ExplainResult, type ExplainRequest } from "../schema";
import { systemPrompt } from "./prompts";
import { ProviderError, userText, type Explainer } from "./provider";

type Name = "openrouter" | "groq";

const CONFIG: Record<Name, { baseUrl: string; keyVar: string; defaultModel: string; maxTokens: number }> = {
  // Defaults checked against each provider's live model list on 19 Dec 2026 (see specs/06-handover.md).
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", keyVar: "OPENROUTER_API_KEY", defaultModel: "google/gemini-3.5-flash-lite", maxTokens: 6000 },
  groq: { baseUrl: "https://api.groq.com/openai/v1", keyVar: "GROQ_API_KEY", defaultModel: "qwen/qwen3.8-27b", maxTokens: 3000 },
  // Groq free tier: 8000 tokens/min and max_tokens counts toward it, so keep it modest (about 2 photos/min).
};

// strict-mode friendly: zod already sets required + additionalProperties:false; drop the $schema key some providers reject
const JSON_SCHEMA: Record<string, unknown> = { ...z.toJSONSchema(ExplainResult) };
delete JSON_SCHEMA.$schema;
const FIELDS_HINT =
  "Return ONLY one JSON object, no markdown fences, with exactly these keys: quality {ok, issue, guidance}, contentType, title, summary, explanation, keyTerms [{term, meaning}], answer. issue is one of none, blurry, dark, cropped, no_content, glare. contentType is one of text, diagram, graph, table, math, mixed, other.";

type Format = "json_schema" | "json_object";

export function openAICompatible(name: Name): Explainer {
  const cfg = CONFIG[name];
  const key = process.env[cfg.keyVar];
  if (!key) throw new ProviderError(503, `${cfg.keyVar} not set`, "no_key");
  const model = process.env.AI_MODEL || cfg.defaultModel;

  const call = async (req: ExplainRequest, format: Format, nudge?: string) => {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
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
        max_tokens: cfg.maxTokens,
        temperature: 0.2,
        response_format:
          format === "json_schema"
            ? { type: "json_schema", json_schema: { name: "saathi_explanation", strict: true, schema: JSON_SCHEMA } }
            : { type: "json_object" },
        messages: [
          { role: "system", content: `${systemPrompt(req.lang, req.detail)}\n\n${FIELDS_HINT}` },
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${req.image}` } },
              { type: "text", text: userText(req) + (nudge ? `\n\n${nudge}` : "") },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(50_000),
    });
    return res;
  };

  return {
    async explain(req) {
      let format: Format = "json_schema";
      let nudge: string | undefined;
      let waited = false;
      // Up to 4 attempts: rate limit → wait once; schema unsupported → JSON mode; invalid JSON → one repair retry.
      for (let attempt = 0; attempt < 4; attempt++) {
        let res: Response;
        try {
          res = await call(req, format, nudge);
        } catch {
          throw new ProviderError(500, `${name} request failed or timed out`);
        }
        if (res.status === 429) {
          // Free tiers reset per minute: wait once if the provider says it's soon, else report "busy".
          const after = Number(res.headers.get("retry-after"));
          if (!waited && after > 0 && after <= 20) {
            waited = true;
            await new Promise((r) => setTimeout(r, after * 1000));
            continue;
          }
          throw new ProviderError(429, `${name} rate limited`);
        }
        if (res.status === 401 || res.status === 403) throw new ProviderError(503, `${name} rejected the key`, "no_key");
        if (res.status === 402) throw new ProviderError(503, `${name} account has no credit`, "no_credit");
        if (!res.ok) {
          // Some models (e.g. on Groq) reject json_schema: fall back to plain JSON mode once.
          if (res.status === 400 && format === "json_schema") {
            format = "json_object";
            continue;
          }
          throw new ProviderError(500, `${name} ${res.status}`);
        }
        const data = await res.json().catch(() => null);
        const choice = data?.choices?.[0];
        const parsed = ExplainResult.safeParse(extractJson(choice?.message?.content ?? ""));
        if (parsed.success) return parsed.data;
        if (choice?.finish_reason === "length") throw new ProviderError(500, `${name} output truncated`);
        nudge = "Your previous reply was not valid JSON for the required keys. Reply again with only the JSON object.";
      }
      throw new ProviderError(500, `${name} returned invalid JSON twice`);
    },
  };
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
