import { z } from "zod";

export const LANGS = ["en", "hi", "mr"] as const;
export type Lang = (typeof LANGS)[number];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_HISTORY = 6;

export const ExplainRequest = z.object({
  // base64 JPEG, no data: prefix
  image: z.string().min(100),
  lang: z.enum(LANGS),
  detail: z.enum(["quick", "tutor"]).default("tutor"),
  question: z.string().trim().max(500).optional(),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) }))
    .max(MAX_HISTORY)
    .optional(),
});
export type ExplainRequest = z.infer<typeof ExplainRequest>;

// Every field is required so the structured-output schema stays simple;
// "none" / "" stand in for "not applicable".
export const ExplainResult = z.object({
  quality: z.object({
    ok: z.boolean(),
    issue: z.enum(["none", "blurry", "dark", "cropped", "no_content", "glare"]),
    guidance: z.string(),
  }),
  contentType: z.enum(["text", "diagram", "graph", "table", "math", "mixed", "other"]),
  title: z.string(),
  summary: z.string(),
  explanation: z.string(),
  keyTerms: z.array(z.object({ term: z.string(), meaning: z.string() })),
  answer: z.string(),
});
export type ExplainResult = z.infer<typeof ExplainResult>;
