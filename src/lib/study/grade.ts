import type { Question } from "@/lib/study/types";

export function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "this",
  "with",
  "from",
  "are",
  "was",
  "were",
  "into",
  "its",
  "has",
  "have",
  "had",
]);

function tokens(value: string): string[] {
  const parts = norm(value)
    .split(" ")
    .filter(Boolean);
  const meaningful = parts.filter((part) => !STOP_WORDS.has(part) && part.length >= 2);
  return meaningful.length > 0 ? meaningful : parts;
}

export function isCorrect(question: Question, given: string): boolean {
  const guess = norm(given);
  if (!guess) return false;
  const answers = question.answer
    .split("|")
    .map((part) => norm(part))
    .filter(Boolean);
  if (answers.length === 0) return false;

  if (question.type === "tf") {
    const truthy = new Set(["true", "t", "yes"]);
    const falsy = new Set(["false", "f", "no"]);
    const expectTrue = answers.some((answer) => truthy.has(answer));
    const expectFalse = answers.some((answer) => falsy.has(answer));
    if (expectTrue && truthy.has(guess)) return true;
    if (expectFalse && falsy.has(guess)) return true;
    return answers.includes(guess);
  }

  if (answers.includes(guess)) return true;
  if (question.type === "mcq") return false;

  const guessWords = new Set(guess.split(" ").filter(Boolean));
  return answers.some((answer) => {
    const expected = tokens(answer);
    if (expected.length === 0) return false;
    const hits = expected.filter((token) => guessWords.has(token)).length;
    return hits / expected.length >= 0.75;
  });
}
