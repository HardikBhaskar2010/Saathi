import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ExplainResult } from "../schema";
import { systemPrompt } from "./prompts";
import { ProviderError, userText, type Explainer } from "./provider";

// one 50 s attempt fits inside the route's 60 s maxDuration and the client's 58 s timeout
const client = new Anthropic({ maxRetries: 0, timeout: 50_000 });
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

export const claude: Explainer = {
  async explain(req) {
    try {
      const response = await client.messages.parse({
        model: MODEL,
        // room for adaptive thinking + long Devanagari text pages; it only caps, it does not slow short answers
        max_tokens: 12000,
        system: systemPrompt(req.lang, req.detail),
        // low effort keeps the answer under the 10 s demo target
        output_config: { effort: "low", format: zodOutputFormat(ExplainResult) },
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: req.image } },
              { type: "text", text: userText(req) },
            ],
          },
        ],
      });
      if (response.stop_reason === "max_tokens") {
        throw new ProviderError(500, "truncated: hit max_tokens");
      }
      if (response.stop_reason === "refusal" || !response.parsed_output) {
        throw new ProviderError(500, `no usable output (${response.stop_reason})`);
      }
      return response.parsed_output;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (error instanceof Anthropic.RateLimitError) throw new ProviderError(429, "rate limited");
      if (error instanceof Anthropic.APIError) {
        throw new ProviderError(error.status === 529 ? 503 : 500, `claude ${error.status}`);
      }
      throw new ProviderError(500, "claude request failed");
    }
  },
};
