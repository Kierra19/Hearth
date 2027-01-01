import type { Attempt, Deck, Settings } from "@/lib/study/types";
import { MAX_QUESTIONS } from "@/lib/study/types";
import { toAttempt, toDeck, toSettings } from "@/lib/study/shape";

export type ImportResult =
  | { kind: "skip" }
  | { kind: "error"; error: string }
  | { kind: "deck"; deck: Deck }
  | { kind: "backup"; decks: Deck[]; attempts: Attempt[]; settings: Settings };

function titleFromName(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Imported deck";
}

export function parseImport(filename: string, text: string, allowBackup: boolean): ImportResult {
  const trimmed = text.trim();
  const lower = filename.toLowerCase();
  const looksJson = lower.endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  if (!looksJson) return { kind: "skip" };
  if (trimmed.length > 5_000_000) {
    return { kind: "error", error: "That file is too large to import." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return lower.endsWith(".json")
      ? { kind: "error", error: "That JSON could not be read." }
      : { kind: "skip" };
  }

  if (Array.isArray(parsed)) {
    const deck = toDeck(
      { title: titleFromName(filename), questions: parsed, sourceName: filename },
      titleFromName(filename),
    );
    return deck && deck.questions.length > 0
      ? { kind: "deck", deck }
      : { kind: "error", error: "No questions were found in that list." };
  }

  if (!parsed || typeof parsed !== "object") return { kind: "skip" };
  const row = parsed as Record<string, unknown>;

  if (Array.isArray(row.decks)) {
    if (!allowBackup) {
      return {
        kind: "error",
        error: "That is a full backup. Open Settings to merge or restore it.",
      };
    }
    const decks = row.decks
      .map((item) => toDeck(item, "Deck"))
      .filter((deck): deck is Deck => Boolean(deck))
      .slice(0, 80);
    if (decks.length === 0) return { kind: "error", error: "That backup has no decks." };
    const attempts = (Array.isArray(row.attempts) ? row.attempts : [])
      .map(toAttempt)
      .filter((attempt): attempt is Attempt => Boolean(attempt))
      .slice(0, 400);
    return { kind: "backup", decks, attempts, settings: toSettings(row.settings) };
  }

  const deck = toDeck(
    { ...row, sourceName: typeof row.sourceName === "string" ? row.sourceName : filename },
    titleFromName(filename),
  );
  if (!deck || (deck.questions.length === 0 && deck.sections.length === 0)) {
    return { kind: "error", error: "That file is not a reviewer or a quiz bank." };
  }
  deck.questions = deck.questions.slice(0, MAX_QUESTIONS);
  return { kind: "deck", deck };
}
