// Local answer matching for "Quiz me": a free fast path before asking the AI to grade.
import type { Grade, QuizGradeRequest } from "./schema";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

// Drop a trailing vowel sign / short ending so "निलय" matches "निलयाला" and "ventricle" matches "ventricles".
const stem = (w: string) => (w.length > 4 ? w.slice(0, -1) : w);

/** True when every word of the key point appears in the answer (allowing simple word endings). */
export function mentions(answer: string, keyPoint: string): boolean {
  const a = norm(answer);
  const k = norm(keyPoint);
  if (!k) return true;
  if (a.includes(k)) return true;
  const words = a.split(" ");
  return k
    .split(" ")
    .filter((w) => w.length > 2)
    .every((kw) => words.some((w) => w.startsWith(stem(kw))));
}

/** Correct only when every key point is clearly present; otherwise null (let the AI judge meaning). */
export function localGrade(req: QuizGradeRequest): Grade | null {
  if (req.keyPoints.length && req.keyPoints.every((k) => mentions(req.answer, k))) {
    return { verdict: "correct", feedback: req.modelAnswer };
  }
  return null;
}
