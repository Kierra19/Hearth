import type { Attempt, Deck } from "@/lib/study/types";

/**
 * Returns question IDs missed on the most recent attempt for the given seat.
 * Pass seat = undefined to check across all seats.
 */
export function dueQuestionIds(
  attempts: Attempt[],
  decks: Deck[],
  source: string,
  seat?: string,
): Set<string> {
  const allowed = new Set<string>();
  const chosen = source === "all" ? decks : decks.filter((deck) => deck.id === source);
  for (const deck of chosen) {
    for (const question of deck.questions) allowed.add(question.id);
  }
  const latest = new Map<string, boolean>();
  const ordered = [...attempts].sort((a, b) => b.finishedAt - a.finishedAt);
  for (const attempt of ordered) {
    if (seat && attempt.seat !== seat) continue;
    const inScope = source === "all" || attempt.deckId === source || attempt.deckId === "all";
    if (!inScope) continue;
    for (const answer of attempt.answers) {
      if (!allowed.has(answer.questionId) || latest.has(answer.questionId)) continue;
      latest.set(answer.questionId, answer.correct);
    }
  }
  const due = new Set<string>();
  for (const [id, correct] of latest) {
    if (!correct) due.add(id);
  }
  return due;
}
