// Free-tier fallback, selected with AI_PROVIDER=gemini. Plain fetch, no extra SDK.
import { ExplainResult } from "../schema";
import { systemPrompt } from "./prompts";
import { ProviderError, userText, type Explainer } from "./provider";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const gemini: Explainer = {
  async explain(req) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt(req.lang, req.detail) + "\n\nReturn only a JSON object with exactly these keys: quality {ok, issue, guidance}, contentType, title, summary, explanation, keyTerms [{term, meaning}], answer." }],
          },
          contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data: req.image } }, { text: userText(req) }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
    if (res.status === 429) throw new ProviderError(429, "rate limited");
    if (!res.ok) throw new ProviderError(500, `gemini ${res.status}`);
    const data = await res.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = ExplainResult.safeParse(safeJson(text));
    if (!parsed.success) throw new ProviderError(500, "gemini returned invalid JSON");
    return parsed.data;
  },
};

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
}
