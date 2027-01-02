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


function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i += 1) {
    const curr = [i];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    prev = curr;
  }
  return prev[n]!;
}

export type GradeOptions = {
  typoTolerant?: boolean;
};

export function isCorrect(question: Question, given: string, options: GradeOptions = {}): boolean {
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

  if (options.typoTolerant) {
    const nearMatch = answers.some((answer) => {
      if (answer.length < 4 || guess.length < 3) return false;
      const maxDist = answer.length >= 8 ? 2 : 1;
      return levenshtein(guess, answer) <= maxDist;
    });
    if (nearMatch) return true;
  }

  const guessWords = new Set(guess.split(" ").filter(Boolean));
  return answers.some((answer) => {
    const expected = tokens(answer);
    if (expected.length === 0) return false;
    const hits = expected.filter((token) => {
      if (guessWords.has(token)) return true;
      if (options.typoTolerant && token.length >= 5) {
        const maxDist = token.length >= 8 ? 2 : 1;
        for (const gw of guessWords) {
          if (levenshtein(gw, token) <= maxDist) return true;
        }
      }
      return false;
    }).length;
    return hits / expected.length >= 0.75;
  });
}
