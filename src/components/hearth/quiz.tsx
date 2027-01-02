import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Download, Flag, Folder, Lightbulb, MessageSquarePlus, Search, X } from "lucide-react";
import { isCorrect } from "@/lib/study/grade";
import { displayKeybind, matchesKeybind } from "@/lib/study/keys";
import { playSound } from "@/lib/study/sound";
import type { AnswerRecord, Attempt, Question, QuestionMode } from "@/lib/study/types";
import { QUESTION_MODES, QUIZ_LENGTHS } from "@/lib/study/types";
import { useStudy } from "@/components/hearth/study-context";
import { downloadText, slug, summaryCardSvg } from "@/lib/study/export-html";
import { TutorialButton } from "@/components/hearth/tutorial";
import { Button, fieldClass } from "@/components/hearth/ui";

type Item = { deckId: string; deckTitle: string; question: Question };
type Phase = "pick" | "ask" | "reveal" | "done" | "flashcards";
type Mode = "set" | "missed" | "flagged";

const PAUSED_QUIZ_KEY = "hearth:paused-quiz";

type PausedQuiz = {
  source: string;
  mode: Mode;
  count: number;
  questionMode?: QuestionMode;
  includeId?: boolean;
  items: Item[];
  index: number;
  records: AnswerRecord[];
  startedAt: number;
  savedAt: number;
};


function missedQuestionIds(
  attempts: Attempt[],
  decks: { id: string; questions: Question[] }[],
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
  const missed = new Set<string>();
  for (const [id, correct] of latest) {
    if (!correct) missed.add(id);
  }
  return missed;
}

function matchesQuestionMode(type: Question["type"], mode: QuestionMode): boolean {
  if (mode === "all") return true;
  if (mode === "mcq-tf") return type === "mcq" || type === "tf";
  return type === mode;
}

function buildLastSeenMap(
  attempts: Attempt[],
  source: string,
  seatName: string,
): Map<string, number> {
  const seen = new Map<string, number>();
  for (const attempt of attempts) {
    if (attempt.seat !== seatName) continue;
    if (source !== "all" && attempt.deckId !== source && attempt.deckId !== "all") continue;
    const stamp = attempt.finishedAt || attempt.startedAt || 0;
    for (const answer of attempt.answers) {
      const prev = seen.get(answer.questionId) ?? -1;
      if (stamp > prev) seen.set(answer.questionId, stamp);
    }
  }
  return seen;
}

function selectUnseenFirst(pool: Item[], targetCount: number, lastSeen: Map<string, number>): Item[] {
  const desired = targetCount === 0 ? pool.length : Math.min(targetCount, pool.length);
  if (desired >= pool.length) return shuffle(pool);
  const unseen: Item[] = [];
  const seen: { item: Item; stamp: number }[] = [];
  for (const item of pool) {
    const stamp = lastSeen.get(item.question.id);
    if (stamp === undefined) unseen.push(item);
    else seen.push({ item, stamp });
  }
  const picked = shuffle(unseen).slice(0, desired);
  if (picked.length < desired) {
    const remaining = desired - picked.length;
    // Shuffle first for random tie-breaking, then order oldest-seen first so skipped items rotate back in.
    const rotatedSeen = shuffle(seen)
      .sort((a, b) => a.stamp - b.stamp)
      .slice(0, remaining)
      .map((entry) => entry.item);
    picked.push(...rotatedSeen);
  }
  return shuffle(picked);
}

function loadPausedQuiz(): PausedQuiz | null {
  try {
    const raw = window.localStorage.getItem(PAUSED_QUIZ_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PausedQuiz;
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) return null;
    if (typeof parsed.index !== "number" || parsed.index >= parsed.items.length) return null;
    const rawMode = parsed.mode as string;
    if (rawMode === "due") parsed.mode = "missed";
    return parsed;
  } catch {
    return null;
  }
}

function savePausedQuiz(data: PausedQuiz): void {
  try {
    window.localStorage.setItem(PAUSED_QUIZ_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors cleanly.
  }
}

function clearPausedQuiz(): void {
  try {
    window.localStorage.removeItem(PAUSED_QUIZ_KEY);
  } catch {
    // Ignore storage errors cleanly.
  }
}

function shuffle<T>(list: T[]): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = next[i]!;
    next[i] = next[j]!;
    next[j] = swap;
  }
  return next;
}

const POSITIONAL_CHOICE_RE =
  /\b(all|none)\s+of\s+the\s+(above|below)\b|\bboth\s+[a-d]\s+and\s+[a-d]\b|\b[a-d]\s+and\s+[a-d]\b/i;

function buildBalancedSlotBag(count: number, numSlots: number): number[] {
  if (count <= 0 || numSlots <= 1) return [];
  // Fill evenly across slots (e.g. 20 MCQs across 4 choices = 5 each),
  // with any remainder assigned to random distinct slots.
  const base = Math.floor(count / numSlots);
  const rem = count % numSlots;
  const bag: number[] = [];
  for (let slot = 0; slot < numSlots; slot += 1) {
    for (let k = 0; k < base; k += 1) bag.push(slot);
  }
  const extraSlots = shuffle(Array.from({ length: numSlots }, (_, idx) => idx)).slice(0, rem);
  bag.push(...extraSlots);

  // Shuffle naturally so it isn't a predictable A-B-C-D cycle; retry briefly to avoid long runs of 4+ identical letters.
  let best = shuffle(bag);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = shuffle(bag);
    let maxRun = 1;
    let run = 1;
    for (let i = 1; i < candidate.length; i += 1) {
      if (candidate[i] === candidate[i - 1]) {
        run += 1;
        if (run > maxRun) maxRun = run;
      } else {
        run = 1;
      }
    }
    best = candidate;
    if (maxRun <= 3) break;
  }
  return best;
}

function randomizeRoundChoices(order: Item[]): Item[] {
  // Group shuffleable MCQs by choice count (usually 4) so each group gets an evenly balanced, shuffled slot bag.
  const bagsBySize = new Map<number, number[]>();
  const sizesNeeded = new Map<number, number>();
  for (const item of order) {
    if (item.question.type !== "mcq" || item.question.choices.length < 2) continue;
    if (item.question.choices.some((c) => POSITIONAL_CHOICE_RE.test(c))) continue;
    const len = item.question.choices.length;
    sizesNeeded.set(len, (sizesNeeded.get(len) ?? 0) + 1);
  }
  for (const [len, total] of sizesNeeded.entries()) {
    bagsBySize.set(len, buildBalancedSlotBag(total, len));
  }

  return order.map((item) => {
    if (item.question.type !== "mcq" || item.question.choices.length < 2) return item;
    if (item.question.choices.some((c) => POSITIONAL_CHOICE_RE.test(c))) return item;

    const choices = item.question.choices;
    const bag = bagsBySize.get(choices.length);
    const targetSlot = bag && bag.length > 0 ? bag.pop()! : Math.floor(Math.random() * choices.length);
    const correctIndex = choices.findIndex((c) => c === item.question.answer);
    if (correctIndex === -1) {
      return { ...item, question: { ...item.question, choices: shuffle(choices) } };
    }
    const correctText = choices[correctIndex]!;
    const distractors = shuffle(choices.filter((_, idx) => idx !== correctIndex));
    const placed: string[] = [];
    let dIdx = 0;
    for (let slot = 0; slot < choices.length; slot += 1) {
      placed.push(slot === targetSlot ? correctText : distractors[dIdx++]!);
    }
    return {
      ...item,
      question: {
        ...item.question,
        choices: placed,
      },
    };
  });
}

function label(type: Question["type"]): string {
  if (type === "tf") return "True or false";
  if (type === "short") return "Short answer";
  return "Choice";
}

export function Quiz() {
  const study = useStudy();
  const initialSource =
    study.activeId && study.decks.some((deck) => deck.id === study.activeId)
      ? study.activeId
      : "all";
  const [source, setSource] = useState<string>(initialSource);
  const [mode, setMode] = useState<Mode>("set");
  const [topicFilter, setTopicFilter] = useState<string>("__all__");
  const [folderFilter, setFolderFilter] = useState<string>("__all__");
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);
  const [presetTopics, setPresetTopics] = useState<string[]>([]);
  const [timeAttackSec, setTimeAttackSec] = useState<number>(0);
  const [questionSecondsLeft, setQuestionSecondsLeft] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<"sure" | "guessed">("sure");
  const [struckChoices, setStruckChoices] = useState<Record<string, boolean>>({});
  const [showHint, setShowHint] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [count, setCount] = useState(study.settings.count);
  const [questionMode, setQuestionMode] = useState<QuestionMode>(study.settings.questionMode);
  const [phase, setPhase] = useState<Phase>("pick");
  const [items, setItems] = useState<Item[]>([]);
  const [index, setIndex] = useState(0);
  const [given, setGiven] = useState("");
  const [records, setRecords] = useState<AnswerRecord[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const [saved, setSaved] = useState(false);
  const [pausedQuiz, setPausedQuiz] = useState<PausedQuiz | null>(() => loadPausedQuiz());
  const [flashQueue, setFlashQueue] = useState<Item[]>([]);
  const [flashFlipped, setFlashFlipped] = useState(false);
  const [flashMastered, setFlashMastered] = useState(0);
  const [flashTotal, setFlashTotal] = useState(0);
  const [flashReverse, setFlashReverse] = useState(false);
  const [flashHistory, setFlashHistory] = useState<{ queue: Item[]; mastered: number }[]>([]);
  const [timerMinutes, setTimerMinutes] = useState(study.settings.defaultTimerMinutes ?? 0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const autoAdvanceRef = useRef<number | null>(null);
  const lastSavedKeyRef = useRef<string>("");

  function clearAutoAdvance() {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      study.setLocked(false);
    };
  }, [study.setLocked]);

  useEffect(() => {
    if ((phase !== "ask" && phase !== "reveal") || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      study.setNotice("Time is up — finishing your round.");
      setSecondsLeft(null);
      study.setLocked(false);
      setPhase("done");
      void finish(records);
      return;
    }
    const id = window.setTimeout(() => setSecondsLeft((s) => (s === null ? null : s - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [phase, secondsLeft]);


  useEffect(() => {
    if (phase !== "ask" || questionSecondsLeft === null) return;
    if (questionSecondsLeft <= 0) {
      gradeCurrent();
      return;
    }
    const id = window.setTimeout(
      () => setQuestionSecondsLeft((s) => (s === null ? null : s - 1)),
      1000,
    );
    return () => window.clearTimeout(id);
  }, [phase, questionSecondsLeft]);

  useEffect(() => {
    if (!study.quizPreset) return;
    const preset = study.quizPreset;
    if (preset.deckId) setSource(preset.deckId);
    if (preset.mode) setMode(preset.mode);
    setTopicFilter(preset.topic ?? "__all__");
    setSelectedFolders(preset.folders ?? []);
    setPresetTopics(preset.topics ?? []);
    if (preset.folders && preset.folders.length > 0) setSource("all");
    if (preset.format === "flashcards") {
      const targetDeck = preset.deckId && preset.deckId !== "all"
        ? study.decks.filter((d) => d.id === preset.deckId)
        : study.decks;
      const cards = shuffle(
        targetDeck.flatMap((d) =>
          d.questions.map((question) => ({ deckId: d.id, deckTitle: d.title, question })),
        ),
      );
      if (cards.length > 0) {
        setFlashQueue(cards);
        setFlashFlipped(false);
        setFlashMastered(0);
        setFlashHistory([]);
        setFlashTotal(cards.length);
        study.setLocked(false);
        setPhase("flashcards");
        study.clearQuizPreset();
        return;
      }
    }
    setPhase("pick");
    study.clearQuizPreset();
  }, [study.quizPreset, study.clearQuizPreset, study.decks, study.setLocked]);

  useEffect(() => {
    if ((phase === "ask" || phase === "reveal") && items.length > 0) {
      const resumeIndex = phase === "reveal" ? index + 1 : index;
      if (resumeIndex < items.length) {
        const saveKey = `${startedAt}:${resumeIndex}:${items.length}`;
        if (lastSavedKeyRef.current === saveKey) return;
        lastSavedKeyRef.current = saveKey;
        const snapshot: PausedQuiz = {
          source,
          mode,
          count,
          questionMode,
          includeId: questionMode === "all" || questionMode === "short",
          items,
          index: resumeIndex,
          records: records.slice(0, resumeIndex),
          startedAt,
          savedAt: Date.now(),
        };
        savePausedQuiz(snapshot);
      }
    }
  }, [phase, source, mode, count, questionMode, items, index, records, startedAt]);

  // If the selected deck was deleted, fall back to "all"
  const safeSource =
    source === "all" || study.decks.some((deck) => deck.id === source) ? source : "all";

  const current = items[index];
  const base = useMemo(() => {
    const chosenBySource =
      safeSource === "all" ? study.decks : study.decks.filter((deck) => deck.id === safeSource);
    const activeFolders =
      selectedFolders.length > 0
        ? selectedFolders
        : folderFilter !== "__all__"
          ? [folderFilter]
          : [];
    const chosen =
      activeFolders.length === 0
        ? chosenBySource
        : chosenBySource.filter((deck) => deck.folder && activeFolders.includes(deck.folder));
    return chosen.flatMap((deck) =>
      deck.questions.map((question) => ({ deckId: deck.id, deckTitle: deck.title, question })),
    );
  }, [safeSource, folderFilter, selectedFolders, study.decks]);
  const missedIds = useMemo(
    () => missedQuestionIds(study.attempts, study.decks, safeSource, study.seatName),
    [study.attempts, study.decks, safeSource, study.seatName],
  );
  const availableFolders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const deck of study.decks) {
      if (!deck.folder) continue;
      counts.set(deck.folder, (counts.get(deck.folder) ?? 0) + deck.questions.length);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [study.decks]);
  const flaggedSet = useMemo(
    () => new Set(study.settings.flaggedIds ?? []),
    [study.settings.flaggedIds],
  );
  const typedBase = useMemo(
    () => base.filter((item) => matchesQuestionMode(item.question.type, questionMode)),
    [base, questionMode],
  );
  const availableTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of typedBase) {
      counts.set(item.question.topic, (counts.get(item.question.topic) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [typedBase]);
  const safeTopic =
    topicFilter === "__all__" || availableTopics.some(([topic]) => topic === topicFilter)
      ? topicFilter
      : "__all__";
  const flaggedCount = useMemo(
    () => typedBase.filter((item) => flaggedSet.has(item.question.id)).length,
    [typedBase, flaggedSet],
  );
  const topicFiltered = useMemo(() => {
    if (safeTopic !== "__all__") return typedBase.filter((item) => item.question.topic === safeTopic);
    if (presetTopics.length > 0) {
      const set = new Set(presetTopics);
      return typedBase.filter((item) => set.has(item.question.topic));
    }
    return typedBase;
  }, [typedBase, safeTopic, presetTopics]);
  const pool =
    mode === "missed"
      ? topicFiltered.filter((item) => missedIds.has(item.question.id))
      : mode === "flagged"
        ? topicFiltered.filter((item) => flaggedSet.has(item.question.id))
        : topicFiltered;
  const hiddenCount = base.length - typedBase.length;
  const lastSeen = useMemo(
    () => buildLastSeenMap(study.attempts, safeSource, study.seatName),
    [study.attempts, safeSource, study.seatName],
  );
  const unseenCount = useMemo(
    () => pool.filter((item) => !lastSeen.has(item.question.id)).length,
    [pool, lastSeen],
  );
  const activeModeInfo =
    QUESTION_MODES.find((entry) => entry.id === questionMode) ?? QUESTION_MODES[0]!;

  function startRound(order: Item[]) {
    clearAutoAdvance();
    setItems(order);
    setIndex(0);
    setGiven("");
    setRecords([]);
    setStartedAt(Date.now());
    setSaved(false);
    setSecondsLeft(timeAttackSec > 0 ? 60 * 60 : timerMinutes > 0 ? timerMinutes * 60 : null);
    setQuestionSecondsLeft(timeAttackSec > 0 ? timeAttackSec : null);
    setConfidence("sure");
    setStruckChoices({});
    setShowHint(false);
    setNoteOpen(false);
    study.setLocked(true);
    setPhase("ask");
  }

  function startFlashcards() {
    if (pool.length === 0) return;
    const cards = shuffle(pool).slice(0, count === 0 ? pool.length : Math.min(count, pool.length));
    setFlashQueue(cards);
    setFlashFlipped(false);
    setFlashMastered(0);
    setFlashHistory([]);
    setFlashTotal(cards.length);
    study.setLocked(false);
    setPhase("flashcards");
  }

  function rateFlashcard(gotIt: boolean) {
    const [head, ...rest] = flashQueue;
    if (!head) return;
    setFlashHistory((prev) => [...prev.slice(-19), { queue: flashQueue, mastered: flashMastered }]);
    if (gotIt) {
      setFlashMastered((value) => value + 1);
      setFlashQueue(rest);
    } else {
      setFlashQueue([...rest, head]);
    }
    setFlashFlipped(false);
  }

  function undoFlashcard() {
    const prev = flashHistory[flashHistory.length - 1];
    if (!prev) return;
    setFlashQueue(prev.queue);
    setFlashMastered(prev.mastered);
    setFlashHistory((h) => h.slice(0, -1));
    setFlashFlipped(false);
  }

  function begin() {
    const order = randomizeRoundChoices(selectUnseenFirst(pool, count, lastSeen));
    clearPausedQuiz();
    setPausedQuiz(null);
    startRound(order);
  }

  function gradeCurrent() {
    if (!current) return;
    const correct = isCorrect(current.question, given, { typoTolerant: study.settings.typoTolerantId });
    let nextStreak = 0;
    if (correct) {
      nextStreak = 1;
      for (let i = records.length - 1; i >= 0; i -= 1) {
        if (records[i]?.correct) nextStreak += 1;
        else break;
      }
    }
    if (study.settings.soundCues) {
      playSound(correct ? "correct" : "wrong", {
        pack: study.settings.soundPack,
        volume: study.settings.soundVolume,
        customSounds: study.settings.customSounds,
        streak: study.settings.comboEffects ? nextStreak : 0,
      });
    }
    setQuestionSecondsLeft(null);
    const next: AnswerRecord[] = [
      ...records,
      {
        questionId: current.question.id,
        given,
        correct,
        confidence: study.settings.confidenceRating ? confidence : undefined,
      },
    ];
    setRecords(next);
    if (study.settings.reveal) {
      setPhase("reveal");
      if (correct && study.settings.autoAdvanceSec > 0) {
        clearAutoAdvance();
        autoAdvanceRef.current = window.setTimeout(() => {
          autoAdvanceRef.current = null;
          advance(next);
        }, study.settings.autoAdvanceSec * 1000);
      }
      return;
    }
    advance(next);
  }

  function advance(nextRecords: AnswerRecord[]) {
    clearAutoAdvance();
    if (index + 1 >= items.length) {
      if (study.settings.soundCues) playSound("done", { pack: study.settings.soundPack, volume: study.settings.soundVolume, customSounds: study.settings.customSounds });
      setSecondsLeft(null);
      study.setLocked(false);
      setPhase("done");
      void finish(nextRecords);
      return;
    }
    setIndex((value) => value + 1);
    setGiven("");
    setConfidence("sure");
    setStruckChoices({});
    setShowHint(false);
    setNoteOpen(false);
    setQuestionSecondsLeft(timeAttackSec > 0 ? timeAttackSec : null);
    setPhase("ask");
  }

  async function finish(nextRecords: AnswerRecord[]) {
    if (saved) return;
    setSaved(true);
    clearPausedQuiz();
    setPausedQuiz(null);
    const titles = [...new Set(items.map((item) => item.deckTitle))];
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      deckId: safeSource === "all" ? "all" : safeSource,
      deckTitle: titles.length === 1 ? titles[0]! : "Whole desk",
      seat: study.seatName,
      startedAt,
      finishedAt: Date.now(),
      score: nextRecords.filter((record) => record.correct).length,
      total: nextRecords.length,
      answers: nextRecords,
    };
    try {
      await study.recordAttempt(attempt);
    } catch {
      study.setNotice("The score could not be saved on this device.");
    }
  }

  function leave() {
    clearAutoAdvance();
    const resumeIndex = phase === "reveal" ? index + 1 : index;
    if (items.length > 0 && resumeIndex < items.length) {
      const snapshot: PausedQuiz = {
        source,
        mode,
        count,
        questionMode,
        includeId: questionMode === "all" || questionMode === "short",
        items,
        index: resumeIndex,
        records: records.slice(0, resumeIndex),
        startedAt,
        savedAt: Date.now(),
      };
      savePausedQuiz(snapshot);
      setPausedQuiz(snapshot);
      study.setNotice(`Saved your spot at question ${resumeIndex + 1} of ${items.length}.`);
    } else {
      clearPausedQuiz();
      setPausedQuiz(null);
    }
    setPhase("pick");
    setItems([]);
    setRecords([]);
    study.setLocked(false);
  }

  function resumePaused() {
    if (!pausedQuiz) return;
    setSource(pausedQuiz.source);
    setMode(pausedQuiz.mode);
    setCount(pausedQuiz.count);
    setQuestionMode(pausedQuiz.questionMode ?? (pausedQuiz.includeId ? "all" : "mcq-tf"));
    setItems(pausedQuiz.items);
    setIndex(pausedQuiz.index);
    setRecords(pausedQuiz.records);
    setStartedAt(pausedQuiz.startedAt);
    setGiven("");
    setSaved(false);
    study.setLocked(true);
    setPhase("ask");
  }

  function discardPausedAndStartOver() {
    clearPausedQuiz();
    setPausedQuiz(null);
    study.setNotice("Cleared unfinished quiz. Pick your settings to start over.");
  }

  function retryMissed() {
    const missed = records.flatMap((record, recordIndex) => {
      const item = items[recordIndex];
      return item && !record.correct ? [item] : [];
    });
    if (missed.length === 0) return;
    startRound(randomizeRoundChoices(shuffle(missed)));
  }

  useEffect(() => {
    if (!study.settings.quizHotkeys) return;
    if (phase === "flashcards") {
      function onFlashKey(event: KeyboardEvent) {
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
        const head = flashQueue[0];
        if (!head) return;
        const kb = study.settings.keybinds;
        if (matchesKeybind(event, kb.flip)) {
          event.preventDefault();
          if (study.settings.soundCues && study.settings.soundFlip) {
            playSound("flip", { pack: study.settings.soundPack, volume: study.settings.soundVolume });
          }
          setFlashFlipped((f) => !f);
        } else if (matchesKeybind(event, kb.flag)) {
          event.preventDefault();
          study.toggleFlag(head.question.id);
        } else if (matchesKeybind(event, kb.flashUndo)) {
          event.preventDefault();
          undoFlashcard();
        } else if (flashFlipped && matchesKeybind(event, kb.flashAgain)) {
          event.preventDefault();
          rateFlashcard(false);
        } else if (flashFlipped && matchesKeybind(event, kb.flashGotIt)) {
          event.preventDefault();
          rateFlashcard(true);
        }
      }
      window.addEventListener("keydown", onFlashKey);
      return () => window.removeEventListener("keydown", onFlashKey);
    }
    if (phase !== "ask" && phase !== "reveal") return;
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (!current) return;
      const kb = study.settings.keybinds;
      if (phase === "reveal" && matchesKeybind(event, kb.check)) {
        event.preventDefault();
        advance(records);
        return;
      }
      if (phase === "ask" && matchesKeybind(event, kb.check) && given && current.question.type !== "short") {
        event.preventDefault();
        gradeCurrent();
        return;
      }
      if (matchesKeybind(event, kb.flag)) {
        event.preventDefault();
        study.toggleFlag(current.question.id);
        return;
      }
      if (phase !== "ask") return;
      const choices = current.question.choices;
      const digit = Number(event.key);
      if (digit >= 1 && digit <= choices.length) {
        event.preventDefault();
        setGiven(choices[digit - 1] ?? "");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!study.ready) return null;

  if (study.decks.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <h1 className="font-serif text-4xl">No bank yet.</h1>
        <p className="text-muted">Drop notes, import a quiz file, or open the sample desk.</p>
        <Button variant="ghost" className="self-start" onClick={() => study.setView("library")}>
          Go to the desk
        </Button>
      </div>
    );
  }

  if (phase === "pick") {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted">Quiz · {study.seatName}</p>
          <h1 className="font-serif text-4xl text-ink">Practice from your local bank.</h1>
          <p className="text-muted">
            Pick a deck, folder, or topic to drill — or study with Flashcards. Shorter decks use every question available.
          </p>
        </header>
        {pausedQuiz ? (
          <section className="flex flex-col gap-3 rounded-2xl border border-accent bg-sheet p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-accent">Unfinished round</p>
              <p className="mt-1 font-serif text-xl text-ink">
                Question {pausedQuiz.index + 1} of {pausedQuiz.items.length}
              </p>
              <p className="text-sm text-muted">
                {pausedQuiz.records.length} answered ·{" "}
                {[...new Set(pausedQuiz.items.map((item) => item.deckTitle))].length === 1
                  ? pausedQuiz.items[0]?.deckTitle
                  : "Whole desk"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={resumePaused}>Continue where I left off</Button>
              <Button variant="ghost" onClick={discardPausedAndStartOver}>
                Start over
              </Button>
            </div>
          </section>
        ) : null}
        <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Which questions</legend>
          <div className="flex flex-col gap-2">
            <Choice
              on={mode === "set"}
              onClick={() => setMode("set")}
              label="Whole set"
              detail={`${typedBase.length} questions`}
            />
            <Choice
              on={mode === "missed"}
              onClick={() => setMode("missed")}
              label="Missed"
              detail={missedIds.size === 0 ? "Nothing missed yet" : `${missedIds.size} missed last time`}
            />
            <Choice
              on={mode === "flagged"}
              onClick={() => setMode("flagged")}
              label="Flagged"
              detail={flaggedCount === 0 ? "Press F during a quiz" : `${flaggedCount} bookmarked`}
            />
          </div>
        </fieldset>
        {availableTopics.length > 0 || availableFolders.length > 0 ? (
          <TopicFolderDropdown
            folders={availableFolders}
            topics={availableTopics}
            selectedFolder={folderFilter}
            selectedFolders={selectedFolders}
            selectedTopic={safeTopic}
            totalCount={typedBase.length}
            onSelectAll={() => {
              setFolderFilter("__all__");
              setSelectedFolders([]);
              setPresetTopics([]);
              setTopicFilter("__all__");
            }}
            onToggleFolder={(folder) => {
              setPresetTopics([]);
              setTopicFilter("__all__");
              setSource("all");
              setSelectedFolders((curr) =>
                curr.includes(folder) ? curr.filter((f) => f !== folder) : [...curr, folder],
              );
              setFolderFilter("__all__");
            }}
            onSelectFolder={(folder) => {
              setPresetTopics([]);
              setSelectedFolders([folder]);
              setFolderFilter(folder);
              setTopicFilter("__all__");
              setSource("all");
            }}
            onSelectTopic={(topic) => {
              setPresetTopics([]);
              setTopicFilter(topic);
            }}
          />
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Source</legend>
          <div className="flex flex-col gap-2">
            <Choice
              on={safeSource === "all"}
              onClick={() => setSource("all")}
              label="Whole desk"
              detail={`${study.decks.reduce((sum, deck) => sum + deck.questions.length, 0)} questions`}
            />
            {study.decks.map((deck) => (
              <Choice
                key={deck.id}
                on={safeSource === deck.id}
                onClick={() => { setSource(deck.id); setFolderFilter("__all__"); }}
                label={deck.title}
                detail={`${deck.questions.length} questions`}
              />
            ))}
          </div>
        </fieldset>
        </div>
        <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">How many</legend>
          <div className="flex flex-wrap gap-2">
            {QUIZ_LENGTHS.map((value) => (
              <Button
                key={value}
                variant={count === value ? "primary" : "ghost"}
                onClick={() => setCount(value)}
              >
                {value}
              </Button>
            ))}
            <Button variant={count === 0 ? "primary" : "ghost"} onClick={() => setCount(0)}>
              All
            </Button>
          </div>
        </fieldset>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium text-ink">Question types</span>
          <select
            value={questionMode}
            onChange={(event) => {
              const next = event.target.value as QuestionMode;
              setQuestionMode(next);
              void study.patchSettings({
                questionMode: next,
                includeIdentification: next === "all" || next === "short",
              });
            }}
            aria-label="Question types"
            className={fieldClass}
          >
            {QUESTION_MODES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-muted">
            {hiddenCount > 0
              ? `${activeModeInfo.hint} · ${typedBase.length} matching, ${hiddenCount} skipped`
              : `${activeModeInfo.hint} · ${typedBase.length} matching`}
          </span>
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium text-ink">Exam timer (optional)</span>
          <select
            value={timerMinutes}
            onChange={(event) => setTimerMinutes(Number(event.target.value))}
            aria-label="Exam timer"
            className={fieldClass}
          >
            <option value={0}>No timer (untimed)</option>
            <option value={10}>10 minutes</option>
            <option value={20}>20 minutes</option>
            <option value={30}>30 minutes</option>
            <option value={60}>60 minutes</option>
          </select>
        </label>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink">Time Attack (60 min + shot clock)</span>
            <TutorialButton onClick={() => study.openFeatureTutorial("timeAttack", "Time Attack")} />
          </div>
          <select
            value={timeAttackSec}
            onChange={(event) => setTimeAttackSec(Number(event.target.value))}
            aria-label="Time Attack shot clock"
            className={fieldClass}
          >
            <option value={0}>Off (normal pace)</option>
            <option value={10}>10 sec per question (60 min cap)</option>
            <option value={15}>15 sec per question (60 min cap)</option>
            <option value={20}>20 sec per question (60 min cap)</option>
            <option value={30}>30 sec per question (60 min cap)</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={begin} disabled={pool.length === 0} className="flex-1">
            {pool.length === 0
              ? mode === "missed"
                ? "Nothing missed yet"
                : mode === "flagged"
                  ? "No flagged questions yet"
                  : hiddenCount > 0
                    ? "No questions match this type — pick another"
                    : "This source has no questions"
              : `Start round (${Math.min(count === 0 ? pool.length : count, pool.length)})`}
          </Button>
          <Button variant="ghost" disabled={pool.length === 0} onClick={startFlashcards}>
            Flashcards
          </Button>
        </div>
        {pool.length > 0 && count !== 0 && pool.length > count ? (
          <p className="-mt-3 text-center text-xs text-muted">
            {unseenCount > 0
              ? `${unseenCount} unseen question${unseenCount === 1 ? "" : "s"} prioritized first; remaining ${pool.length - unseenCount} rotate back in on future rounds.`
              : `All ${pool.length} questions seen — oldest-seen questions rotate back in first.`}
          </p>
        ) : null}
        </div>
        </div>
      </div>
    );
  }

  if (phase === "flashcards") {
    const head = flashQueue[0];
    if (!head) {
      return (
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
          <p className="text-sm font-medium text-muted">Flashcards complete</p>
          <h1 className="font-serif text-4xl text-ink">
            All {flashTotal} card{flashTotal === 1 ? "" : "s"} cleared.
          </h1>
          <div className="flex flex-wrap gap-2">
            <Button onClick={startFlashcards}>Flip again</Button>
            <Button variant="ghost" onClick={() => setPhase("pick")}>
              Back to quiz setup
            </Button>
          </div>
        </div>
      );
    }
    const isCardFlagged = flaggedSet.has(head.question.id);
    const pct = flashTotal > 0 ? (flashMastered / flashTotal) * 100 : 0;
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm tabular-nums text-muted">
            {flashMastered} / {flashTotal} got it · {flashQueue.length} left
          </p>
          <div className="flex items-center gap-2">
            {flashHistory.length > 0 ? (
              <button
                type="button"
                onClick={undoFlashcard}
                title="Undo last rating (Z)"
                className="inline-flex min-h-9 items-center rounded-full border border-line bg-sheet px-3 text-xs font-medium text-muted hover:text-ink"
              >
                Undo (Z)
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setFlashReverse((r) => !r)}
              aria-pressed={flashReverse}
              title="Swap front & back sides"
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium ${
                flashReverse
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-sheet text-muted hover:text-ink"
              }`}
            >
              {flashReverse ? "A → Q" : "Q → A"}
            </button>
            <button
              type="button"
              onClick={() => study.toggleFlag(head.question.id)}
              aria-pressed={isCardFlagged}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${
                isCardFlagged
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-sheet text-muted hover:text-ink"
              }`}
            >
              <Flag className="size-3.5" aria-hidden="true" />
              {isCardFlagged ? "Flagged" : "Flag"}
            </button>
            <button
              type="button"
              className="min-h-11 px-2 text-sm text-muted hover:text-ink"
              onClick={() => setPhase("pick")}
            >
              Exit
            </button>
          </div>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
        <button
          type="button"
          onClick={() => setFlashFlipped((f) => !f)}
          className="flex min-h-[260px] w-full flex-col items-start justify-center gap-4 rounded-3xl border border-line bg-sheet p-8 text-left transition hover:border-accent"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-accent">
            {flashFlipped
              ? flashReverse
                ? `${head.deckTitle} › ${head.question.topic} · Question`
                : `${head.deckTitle} › ${head.question.topic} · Answer`
              : flashReverse
                ? `${head.deckTitle} › ${head.question.topic} · Answer`
                : `${head.deckTitle} › ${head.question.topic}`}
          </p>
          {flashFlipped !== flashReverse ? (
            <>
              <p className="font-serif text-3xl text-ink">{head.question.answer}</p>
              {head.question.explanation ? (
                <p className="text-sm text-muted">{head.question.explanation}</p>
              ) : null}
            </>
          ) : (
            <p className="font-serif text-3xl text-ink">{head.question.prompt}</p>
          )}
          <span className="mt-auto text-xs text-muted">
            {flashFlipped ? "Click or press Space to flip back." : "Click or press Space to reveal the answer."}
          </span>
        </button>
        {flashFlipped ? (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="ghost" onClick={() => rateFlashcard(false)}>
              Again (1)
            </Button>
            <Button onClick={() => rateFlashcard(true)}>Got it (2)</Button>
          </div>
        ) : (
          <Button onClick={() => setFlashFlipped(true)}>Show answer</Button>
        )}
      </div>
    );
  }

  if (phase === "done") {
    const score = records.filter((record) => record.correct).length;
    const misses = records
      .map((record, recordIndex) => ({ record, item: items[recordIndex] }))
      .filter((entry) => entry.item && !entry.record.correct);
    const luckyGuesses = records
      .map((record, recordIndex) => ({ record, item: items[recordIndex] }))
      .filter((entry) => entry.item && entry.record.correct && entry.record.confidence === "guessed");
    let bestStreak = 0;
    let run = 0;
    for (const r of records) {
      if (r.correct) {
        run += 1;
        if (run > bestStreak) bestStreak = run;
      } else {
        run = 0;
      }
    }
    const durationSec = startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : 0;
    const roundTitle = [...new Set(items.map((it) => it.deckTitle))].length === 1 ? items[0]!.deckTitle : "Whole desk";
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <p className="text-sm font-medium text-muted">{study.seatName}</p>
        <h1 className="font-serif text-5xl tabular-nums text-ink">
          {score}/{records.length}
        </h1>
        <p className="text-muted">
          Saved locally on this device · Best streak: {bestStreak}
          {luckyGuesses.length > 0 ? ` · ${luckyGuesses.length} lucky guess${luckyGuesses.length === 1 ? "" : "es"}` : ""}
        </p>
        {misses.length > 0 ? (
          <ul className="flex flex-col gap-4">
            {misses.map(({ record, item }, idx) =>
              item ? (
                <li
                  key={`${record.questionId}-${idx}`}
                  className="rounded-2xl border border-line bg-sheet p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-accent">{item.question.topic}</p>
                    <button
                      type="button"
                      onClick={() => study.toggleFlag(item.question.id)}
                      aria-pressed={flaggedSet.has(item.question.id)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs ${
                        flaggedSet.has(item.question.id)
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-line bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      <Flag className="size-3" aria-hidden="true" />
                      {flaggedSet.has(item.question.id) ? "Flagged" : "Flag"}
                    </button>
                  </div>
                  <p className="mt-1 text-base">{item.question.prompt}</p>
                  <p className="mt-2 text-sm text-bad">You said: {record.given || "nothing"}</p>
                  <p className="text-sm text-good">Answer: {item.question.answer}</p>
                  {item.question.explanation ? (
                    <p className="mt-2 text-sm text-muted">{item.question.explanation}</p>
                  ) : null}
                </li>
              ) : null,
            )}
          </ul>
        ) : (
          <p className="text-ink">Clean round.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {misses.length > 0 ? <Button onClick={retryMissed}>Retry missed</Button> : null}
          {luckyGuesses.length > 0 ? (
            <Button
              variant="ghost"
              onClick={() => {
                const retryItems = luckyGuesses.flatMap((e) => (e.item ? [e.item] : []));
                startRound(randomizeRoundChoices(shuffle(retryItems)));
              }}
            >
              Retry lucky guesses ({luckyGuesses.length})
            </Button>
          ) : null}
          <Button
            variant="ghost"
            onClick={() => {
              const svg = summaryCardSvg({
                title: roundTitle,
                seat: study.seatName,
                score,
                total: records.length,
                durationSec,
                bestStreak,
                luckyGuesses: luckyGuesses.length,
                dateLabel: new Date().toISOString().slice(0, 10),
              });
              const filename = `hearth-summary-${slug(roundTitle)}.svg`;
              void downloadText(filename, svg, "image/svg+xml").then((o) => {
                if (o === "saved") study.setNotice(`Saved summary card ${filename}.`);
              });
            }}
          >
            <Download className="size-4" aria-hidden="true" />
            Save summary card
          </Button>
          <TutorialButton onClick={() => study.openFeatureTutorial("summaryCard", "Summary Card")} />
          <Button variant={misses.length > 0 ? "ghost" : "primary"} onClick={() => setPhase("pick")}>
            Quiz again
          </Button>
          <Button variant="ghost" onClick={() => study.setView("read")}>
            Read the reviewer
          </Button>
        </div>
      </div>
    );
  }

  if (!current) return null;
  const revealed = phase === "reveal";
  const correct = revealed && isCorrect(current.question, given, { typoTolerant: study.settings.typoTolerantId });
  const isFlagged = flaggedSet.has(current.question.id);
  let streak = 0;
  for (let i = records.length - 1; i >= 0; i -= 1) {
    if (records[i]?.correct) streak += 1;
    else break;
  }

  const existingNote = study.settings.questionNotes?.[current.question.id] ?? "";
  const feverClass =
    study.settings.comboEffects && streak >= 5
      ? streak >= 15
        ? "rounded-3xl ring-2 ring-accent/60 p-4 shadow-lg"
        : streak >= 10
          ? "rounded-3xl ring-2 ring-good/50 p-4 shadow-md"
          : "rounded-3xl ring-1 ring-good/40 p-4"
      : "";

  return (
    <div className={`mx-auto flex w-full max-w-2xl flex-col gap-6 transition-all ${feverClass}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <p className="text-sm tabular-nums text-muted">
            {index + 1} / {items.length}
          </p>
          {secondsLeft !== null ? (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                secondsLeft <= 60 ? "bg-bad-soft text-bad" : "border border-line bg-sheet text-ink"
              }`}
            >
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
            </span>
          ) : null}
          {questionSecondsLeft !== null ? (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                questionSecondsLeft <= 5 ? "bg-bad-soft text-bad" : "border border-accent bg-sheet text-accent"
              }`}
            >
              {questionSecondsLeft}s
            </span>
          ) : null}
          {streak >= 3 ? (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${streak >= 10 && study.settings.comboEffects ? "bg-accent text-accent-ink" : "bg-good-soft text-good"}`}>
              {streak} in a row{study.settings.comboEffects && streak >= 5 ? " 🔥" : ""}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => study.toggleFlag(current.question.id)}
            aria-pressed={isFlagged}
            title="Flag question (F)"
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${
              isFlagged
                ? "border-accent bg-accent text-accent-ink"
                : "border-line bg-sheet text-muted hover:text-ink"
            }`}
          >
            <Flag className="size-3.5" aria-hidden="true" />
            {isFlagged ? "Flagged" : "Flag"}
          </button>
          <button type="button" className="min-h-11 px-2 text-sm text-muted hover:text-ink" onClick={leave}>
            Leave round
          </button>
        </div>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-line">
        <div className="h-full bg-accent" style={{ width: `${(index / items.length) * 100}%` }} />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-accent">
          {current.deckTitle} · {label(current.question.type)}{study.settings.showQuizTopic ? ` · ${current.question.topic}` : ""}
        </p>
        <h1 className="font-serif text-3xl text-ink md:text-4xl">{current.question.prompt}</h1>
        {!revealed && existingNote && study.settings.showHintsInQuiz ? (
          <div className="pt-1">
            {showHint ? (
              <p className="rounded-xl border border-line bg-sheet px-3 py-2 text-xs italic text-muted">
                Hint: {existingNote}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sheet px-3 py-1 text-xs text-muted hover:border-accent hover:text-ink"
              >
                <Lightbulb className="size-3.5 text-accent" aria-hidden="true" />
                Show personal hint
              </button>
            )}
          </div>
        ) : null}
      </div>
      {current.question.type === "short" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!revealed) gradeCurrent();
            else advance(records);
          }}
        >
          <input
            value={given}
            onChange={(event) => setGiven(event.target.value)}
            disabled={revealed}
            className={fieldClass}
            placeholder="Type the answer"
            aria-label="Answer"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" className="flex-1" disabled={!revealed && !given.trim()}>
              {revealed ? "Next" : "Check"}
            </Button>
            {!revealed && study.settings.confidenceRating ? (
              <div className="inline-flex rounded-xl border border-line bg-sheet p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setConfidence("sure")}
                  aria-pressed={confidence === "sure"}
                  className={`rounded-lg px-2.5 py-1 font-medium ${confidence === "sure" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
                >
                  Sure
                </button>
                <button
                  type="button"
                  onClick={() => setConfidence("guessed")}
                  aria-pressed={confidence === "guessed"}
                  className={`rounded-lg px-2.5 py-1 font-medium ${confidence === "guessed" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
                >
                  Guessed
                </button>
              </div>
            ) : null}
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          {current.question.choices.map((choice, choiceIndex) => {
            const selected = given === choice;
            const choiceKey = `${current.question.id}:${choiceIndex}`;
            const struck = study.settings.strikeThroughChoices && Boolean(struckChoices[choiceKey]);
            const show = revealed && (choice === current.question.answer || selected);
            const tone = !show
              ? selected
                ? "border-accent bg-sheet"
                : "border-line bg-sheet"
              : choice === current.question.answer
                ? "border-good bg-good-soft"
                : "border-bad bg-bad-soft";
            return (
              <div key={choiceKey} className="flex items-stretch gap-1.5">
                <button
                  type="button"
                  disabled={revealed}
                  onClick={() => setGiven(choice)}
                  onContextMenu={(event) => {
                    if (!study.settings.strikeThroughChoices || revealed) return;
                    event.preventDefault();
                    setStruckChoices((prev) => ({ ...prev, [choiceKey]: !prev[choiceKey] }));
                  }}
                  className={`min-h-11 flex-1 rounded-xl border px-4 py-3 text-left text-base transition ${tone} ${struck && !show ? "line-through opacity-45" : ""}`}
                >
                  <span className="mr-2 tabular-nums text-muted">{choiceIndex + 1}</span>
                  {choice}
                </button>
                {study.settings.strikeThroughChoices && !revealed && current.question.type === "mcq" ? (
                  <button
                    type="button"
                    onClick={() => setStruckChoices((prev) => ({ ...prev, [choiceKey]: !prev[choiceKey] }))}
                    title={struck ? "Restore choice" : "Strike out choice"}
                    aria-label={struck ? `Restore choice ${choiceIndex + 1}` : `Strike out choice ${choiceIndex + 1}`}
                    className={`inline-flex w-9 shrink-0 items-center justify-center rounded-xl border text-xs ${struck ? "border-accent bg-paper text-accent" : "border-line bg-sheet text-muted hover:text-ink"}`}
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            );
          })}
          {!revealed ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button className="flex-1" disabled={!given} onClick={gradeCurrent}>
                Check
              </Button>
              {study.settings.confidenceRating ? (
                <div className="inline-flex rounded-xl border border-line bg-sheet p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setConfidence("sure")}
                    aria-pressed={confidence === "sure"}
                    className={`rounded-lg px-2.5 py-1 font-medium ${confidence === "sure" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
                  >
                    Sure
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfidence("guessed")}
                    aria-pressed={confidence === "guessed"}
                    className={`rounded-lg px-2.5 py-1 font-medium ${confidence === "guessed" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
                  >
                    Guessed
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <Button className="mt-2" onClick={() => advance(records)}>
              Next
            </Button>
          )}
        </div>
      )}
      {revealed ? (
        <div className="flex flex-col gap-2">
          <p
            className={`rounded-xl px-4 py-3 text-sm ${
              correct ? "bg-good-soft text-good" : "bg-bad-soft text-bad"
            }`}
          >
            {correct ? "Right." : `Not quite. ${current.question.answer}`}
            {current.question.explanation ? ` ${current.question.explanation}` : ""}
          </p>
          {noteOpen ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void study.setQuestionNote(current.question.id, noteDraft);
                setNoteOpen(false);
                study.setNotice("Saved personal note.");
              }}
            >
              <input
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                maxLength={280}
                autoFocus
                placeholder="1-line memory hook or hint for next time…"
                className={`${fieldClass} min-w-[200px] flex-1`}
              />
              <Button type="submit">Save note</Button>
              <Button type="button" variant="ghost" onClick={() => setNoteOpen(false)}>Cancel</Button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNoteDraft(existingNote);
                  setNoteOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sheet px-3 py-1 text-xs text-muted hover:border-accent hover:text-ink"
              >
                <MessageSquarePlus className="size-3.5" aria-hidden="true" />
                {existingNote ? "Edit personal note" : "+ Note / Hint"}
              </button>
              {existingNote ? (
                <span className="text-xs italic text-muted">“{existingNote}”</span>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted">Keys 1–4 pick a choice · {displayKeybind(study.settings.keybinds.check)} checks · {displayKeybind(study.settings.keybinds.flag)} flags.</p>
      )}
    </div>
  );
}

function Choice({
  on,
  onClick,
  label: text,
  detail,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  detail: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left ${
        on ? "border-accent bg-sheet" : "border-line bg-sheet"
      }`}
    >
      <span className="font-medium text-ink">{text}</span>
      <span className="text-sm tabular-nums text-muted">{detail}</span>
    </button>
  );
}

type DropdownOption = {
  kind: "folder" | "topic";
  name: string;
  count: number;
};

function TopicFolderDropdown({
  folders,
  topics,
  selectedFolder,
  selectedFolders,
  selectedTopic,
  totalCount,
  onSelectAll,
  onToggleFolder,
  onSelectFolder: _onSelectFolder,
  onSelectTopic,
}: {
  folders: [string, number][];
  topics: [string, number][];
  selectedFolder: string;
  selectedFolders: string[];
  selectedTopic: string;
  totalCount: number;
  onSelectAll: () => void;
  onToggleFolder: (folder: string) => void;
  onSelectFolder: (folder: string) => void;
  onSelectTopic: (topic: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const allOptions = useMemo<DropdownOption[]>(() => {
    const items: DropdownOption[] = [];
    for (const [name, count] of folders) items.push({ kind: "folder", name, count });
    for (const [name, count] of topics) items.push({ kind: "topic", name, count });
    return items;
  }, [folders, topics]);

  const query = search.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!query) return allOptions;
    const startsWith: DropdownOption[] = [];
    const contains: DropdownOption[] = [];
    for (const option of allOptions) {
      const lower = option.name.toLowerCase();
      if (lower.startsWith(query)) startsWith.push(option);
      else if (lower.includes(query)) contains.push(option);
    }
    return [...startsWith, ...contains];
  }, [allOptions, query]);

  const hasMore = matches.length > 5;
  const visible = expanded ? matches : matches.slice(0, 5);

  const activeLabel =
    selectedTopic !== "__all__"
      ? selectedTopic
      : selectedFolders.length > 1
        ? `${selectedFolders.length} folders mixed`
        : selectedFolders.length === 1
          ? `Folder: ${selectedFolders[0]}`
          : selectedFolder !== "__all__"
            ? `Folder: ${selectedFolder}`
            : `All topics (${totalCount})`;

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">Topic / Folder filter</span>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setExpanded(false);
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`${fieldClass} flex items-center justify-between gap-2 text-left`}
      >
        <span className="truncate">{activeLabel}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          className="absolute left-0 right-0 top-full z-30 mt-1 flex flex-col overflow-hidden rounded-2xl border border-line bg-sheet shadow-xl"
          role="listbox"
          aria-label="Filter by topic or folder"
        >
          <div className="relative border-b border-line bg-paper p-2">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setExpanded(false);
              }}
              placeholder="Search folders or topics (e.g. ea → earth)…"
              aria-label="Search folders or topics"
              autoFocus
              className="h-9 w-full rounded-xl border border-line bg-sheet pl-8 pr-8 text-sm text-ink outline-none focus:border-accent"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setExpanded(false);
                }}
                aria-label="Clear search"
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted hover:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5">
            <button
              type="button"
              role="option"
              aria-selected={selectedFolder === "__all__" && selectedTopic === "__all__"}
              onClick={() => {
                onSelectAll();
                setSearch("");
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                selectedFolder === "__all__" && selectedTopic === "__all__"
                  ? "bg-accent text-accent-ink"
                  : "text-ink hover:bg-paper"
              }`}
            >
              <span className="font-medium">All topics</span>
              <span className="text-xs opacity-75">{totalCount}</span>
            </button>

            {visible.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted">
                No folders or topics match “{search.trim()}”.
              </p>
            ) : (
              visible.map((option) => {
                const isSelected =
                  option.kind === "folder"
                    ? (selectedFolders.includes(option.name) || selectedFolder === option.name) && selectedTopic === "__all__"
                    : selectedTopic === option.name;
                return (
                  <button
                    key={`${option.kind}:${option.name}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      if (option.kind === "folder") {
                        onToggleFolder(option.name);
                      } else {
                        onSelectTopic(option.name);
                        setSearch("");
                        setOpen(false);
                      }
                    }}
                    className={`mt-0.5 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                      isSelected
                        ? "bg-accent text-accent-ink"
                        : "text-ink hover:bg-paper"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {option.kind === "folder" ? (
                        isSelected ? <Check className="size-3.5 shrink-0" aria-hidden="true" /> : <Folder className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      ) : null}
                      <span className="truncate">{option.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[11px] opacity-75">
                      <span className="rounded-full border border-current/25 px-1.5 py-0.5">
                        {option.kind === "folder" ? "Folder" : "Topic"}
                      </span>
                      <span className="tabular-nums">{option.count}</span>
                    </span>
                  </button>
                );
              })
            )}

            {hasMore && !expanded ? (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="mt-0.5 flex w-full items-center justify-center rounded-xl border border-dashed border-line px-3 py-2 text-xs font-medium text-muted hover:border-accent hover:text-ink"
              >
                … Show more ({matches.length - 5} more)
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
