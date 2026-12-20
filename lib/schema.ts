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

// ---------- Quiz me ----------
// Questions are made from the explanation text already on the phone (no image), so a quiz costs few tokens.
export const QuizMakeRequest = z.object({
  action: z.literal("make"),
  lang: z.enum(LANGS),
  title: z.string().max(300),
  summary: z.string().max(2000),
  explanation: z.string().max(12000),
  keyTerms: z.array(z.object({ term: z.string().max(200), meaning: z.string().max(500) })).max(12),
});

export const QuizQuestion = z.object({
  question: z.string(),
  keyPoints: z.array(z.string()),
  modelAnswer: z.string(),
});
export type QuizQuestion = z.infer<typeof QuizQuestion>;
export const Quiz = z.object({ questions: z.array(QuizQuestion) });

export const QuizGradeRequest = z.object({
  action: z.literal("grade"),
  lang: z.enum(LANGS),
  question: z.string().max(500),
  keyPoints: z.array(z.string().max(200)).max(6),
  modelAnswer: z.string().max(800),
  answer: z.string().trim().min(1).max(500),
});
export type QuizGradeRequest = z.infer<typeof QuizGradeRequest>;

export const Grade = z.object({
  verdict: z.enum(["correct", "almost", "wrong"]),
  feedback: z.string(),
});
export type Grade = z.infer<typeof Grade>;

export const QuizRequest = z.discriminatedUnion("action", [QuizMakeRequest, QuizGradeRequest]);
