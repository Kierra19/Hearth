import type { AmbientKind } from "@/lib/study/ambient";
import type { Attempt, CornerStyleId, Deck, FolderMeta, FontPresetId, Profile, Question, QuestionMode, QuestionType, ReaderHighlight, Section, Settings, TextSizeId, ThemeColors, ThemePresetId } from "@/lib/study/types";
import { isValidImageDataUrl } from "@/lib/study/images";
import { DEFAULT_KEYBINDS, type KeybindAction, type KeybindMap } from "@/lib/study/keys";
import { isValidAudioDataUrl, type CustomSounds, type SoundPackId } from "@/lib/study/sound";
import { defaultSettings, defaultThemeColors, MAX_QUESTIONS, MAX_SECTIONS, QUIZ_LENGTHS } from "@/lib/study/types";
import { HEX_RE } from "@/lib/study/themes";

export function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function clipBlock(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r/g, "").trim().slice(0, max);
}

function rec(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function strings(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const text = clip(item, maxLen);
    if (text) out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function asType(value: unknown, choices: string[]): QuestionType {
  const raw = clip(value, 20).toLowerCase();
  if (raw === "tf" || raw === "truefalse" || raw === "boolean") return "tf";
  if (raw === "short" || raw === "text" || raw === "written") return "short";
  if (raw === "mcq" || raw === "multiple" || raw === "choice") return "mcq";
  if (choices.length >= 2) return "mcq";
  return "short";
}

function cleanChoice(value: string): string {
  return value.replace(/^[A-F][).:\-]\s+/i, "").trim();
}

export function toQuestion(input: unknown): Question | null {
  const row = rec(input);
  if (!row) return null;
  const prompt = clip(row.prompt ?? row.question ?? row.q, 400);
  if (prompt.length < 4) return null;
  let choices = strings(row.choices ?? row.options ?? row.answers, 6, 180).map(cleanChoice);
  const rawAnswer = row.answer ?? row.correct ?? row.solution;
  let answer =
    (typeof rawAnswer === "number" && choices[rawAnswer]
      ? choices[rawAnswer]
      : typeof rawAnswer === "boolean"
        ? rawAnswer
          ? "True"
          : "False"
        : clip(rawAnswer, 240)) ?? "";
  const type = asType(row.type, choices);

  if (type === "tf") {
    choices = ["True", "False"];
    const n = answer.toLowerCase();
    if (n.startsWith("t") || n === "yes") answer = "True";
    else if (n.startsWith("f") || n === "no") answer = "False";
    else return null;
  } else if (type === "mcq") {
    const cleaned = cleanChoice(answer);
    const exact = choices.find((choice) => choice.toLowerCase() === cleaned.toLowerCase());
    if (exact) {
      answer = exact;
    } else if (/^[A-F]$/i.test(answer.trim())) {
      const idx = answer.trim().toUpperCase().charCodeAt(0) - 65;
      if (choices[idx]) answer = choices[idx]!;
    } else {
      answer = cleaned;
    }
    if (choices.length < 2 || !answer || !choices.includes(answer)) return null;
  } else {
    choices = [];
    if (!answer) return null;
  }

  const id = clip(row.id, 80) || newId("q");
  return {
    id,
    type,
    topic: clip(row.topic ?? row.tag ?? row.section, 40) || "General",
    prompt,
    choices,
    answer,
    explanation: clip(row.explanation ?? row.reason ?? row.why, 400),
  };
}

export function toSection(input: unknown): Section | null {
  const row = rec(input);
  if (!row) return null;
  const heading = clip(row.heading ?? row.title ?? row.name, 80);
  const summary = clipBlock(row.summary ?? row.body ?? row.text, 1800);
  const points = strings(row.points ?? row.bullets ?? row.keyPoints, 12, 260);
  const remember = clip(row.remember ?? row.note ?? row.trap, 260);
  if (!heading && !summary && points.length === 0) return null;
  return {
    id: clip(row.id, 80) || newId("s"),
    heading: heading || "Notes",
    summary,
    points,
    remember,
  };
}

export function toDeck(input: unknown, fallbackTitle: string): Deck | null {
  const row = rec(input);
  if (!row) return null;
  const sections = (Array.isArray(row.sections) ? row.sections : [])
    .map(toSection)
    .filter((section): section is Section => Boolean(section))
    .slice(0, MAX_SECTIONS);
  const rawQuestions = Array.isArray(row.questions)
    ? row.questions
    : Array.isArray(row.quiz)
      ? row.quiz
      : [];
  const questions = rawQuestions
    .map(toQuestion)
    .filter((question): question is Question => Boolean(question))
    .slice(0, MAX_QUESTIONS);
  const overview = clipBlock(row.overview ?? row.summary ?? "", 800);
  if (sections.length === 0 && questions.length === 0 && !overview) return null;
  if (sections.length === 0 && (overview || questions.length > 0)) {
    sections.push({
      id: newId("s"),
      heading: clip(row.title, 80) || fallbackTitle || "Reviewer",
      summary: overview || "Imported question bank.",
      points: [],
      remember: "",
    });
  }
  const now = Date.now();
  return {
    id: clip(row.id, 80) || newId("deck"),
    title: clip(row.title ?? row.name, 80) || fallbackTitle || "Untitled deck",
    subject: clip(row.subject ?? row.topic, 40) || "General",
    folder: clip(row.folder, 40) || undefined,
    overview: overview || sections[0]?.summary || "",
    sourceName: clip(row.sourceName ?? row.source, 180) || fallbackTitle,
    createdAt: typeof row.createdAt === "number" ? row.createdAt : now,
    updatedAt: now,
    sections,
    questions,
  };
}

export function toAttempt(input: unknown): Attempt | null {
  const row = rec(input);
  if (!row) return null;
  const answers = Array.isArray(row.answers) ? row.answers : [];
  const clean: Attempt["answers"] = [];
  for (const item of answers) {
    if (clean.length >= MAX_QUESTIONS) break;
    const answer = rec(item);
    if (!answer) continue;
    const questionId = clip(answer.questionId, 80);
    if (!questionId) continue;
    const rowAnswer: Attempt["answers"][number] = {
      questionId,
      given: clip(answer.given, 240),
      correct: Boolean(answer.correct),
    };
    if (answer.confidence === "guessed" || answer.confidence === "sure") {
      rowAnswer.confidence = answer.confidence;
    }
    clean.push(rowAnswer);
  }
  const total = typeof row.total === "number" ? row.total : clean.length;
  const score = typeof row.score === "number" ? row.score : clean.filter((item) => item.correct).length;
  if (!total) return null;
  return {
    id: clip(row.id, 80) || newId("try"),
    deckId: clip(row.deckId, 80) || "deck",
    deckTitle: clip(row.deckTitle, 80) || "Deck",
    seat: clip(row.seat, 40) || "You",
    startedAt: typeof row.startedAt === "number" ? row.startedAt : Date.now(),
    finishedAt: typeof row.finishedAt === "number" ? row.finishedAt : Date.now(),
    score,
    total,
    answers: clean,
  };
}

const VALID_PRESETS = new Set<ThemePresetId>(["mono", "hearth", "hof", "dottore", "sage", "midnight", "custom"]);
const VALID_FONTS = new Set<FontPresetId>(["system", "editorial", "modern", "classic", "mono", "warm"]);
const VALID_MODES = new Set<QuestionMode>(["mcq-tf", "all", "mcq", "tf", "short"]);
const VALID_TEXT_SIZES = new Set<TextSizeId>(["compact", "default", "large"]);
const VALID_CORNERS = new Set<CornerStyleId>(["sharp", "soft", "round"]);
const VALID_SOUND_PACKS = new Set<SoundPackId>(["chime", "marimba", "pop", "tick", "retro"]);
const VALID_AMBIENT = new Set<AmbientKind>(["off", "rain", "brown", "crackle", "custom"]);

function hexOr(value: unknown, fallback: string): string {
  return typeof value === "string" && HEX_RE.test(value) ? value.toLowerCase() : fallback;
}

function toThemeColors(input: unknown): ThemeColors {
  const row = rec(input);
  if (!row) return { ...defaultThemeColors };
  return {
    paper: hexOr(row.paper, defaultThemeColors.paper),
    sheet: hexOr(row.sheet, defaultThemeColors.sheet),
    ink: hexOr(row.ink, defaultThemeColors.ink),
    cover: hexOr(row.cover, defaultThemeColors.cover),
    accent: hexOr(row.accent, defaultThemeColors.accent),
  };
}

export function toSettings(input: unknown): Settings {
  const row = rec(input);
  if (!row) return { ...defaultSettings, customColors: { ...defaultThemeColors } };
  const count = typeof row.count === "number" ? row.count : defaultSettings.count;
  const validCount =
    count === 0 || QUIZ_LENGTHS.includes(count as (typeof QUIZ_LENGTHS)[number])
      ? count
      : defaultSettings.count;
  const presetRaw = typeof row.themePreset === "string" ? row.themePreset : defaultSettings.themePreset;
  const themePreset: ThemePresetId = VALID_PRESETS.has(presetRaw as ThemePresetId)
    ? (presetRaw as ThemePresetId)
    : defaultSettings.themePreset;
  const fontRaw = typeof row.fontPreset === "string" ? row.fontPreset : defaultSettings.fontPreset;
  const fontPreset: FontPresetId = VALID_FONTS.has(fontRaw as FontPresetId)
    ? (fontRaw as FontPresetId)
    : defaultSettings.fontPreset;
  const legacyIncludeId = typeof row.includeIdentification === "boolean" ? row.includeIdentification : false;
  const modeRaw = typeof row.questionMode === "string" ? row.questionMode : "";
  const questionMode: QuestionMode = VALID_MODES.has(modeRaw as QuestionMode)
    ? (modeRaw as QuestionMode)
    : legacyIncludeId
      ? "all"
      : defaultSettings.questionMode;
  const legacyYou = clip(row.you, 32);
  const legacyPartner = clip(row.partner, 32);
  const legacySeat = row.seat === "partner" ? "partner" : "you";

  let profiles: Profile[] = [];
  if (Array.isArray(row.profiles)) {
    const seen = new Set<string>();
    for (const item of row.profiles) {
      const p = rec(item);
      if (!p) continue;
      const name = clip(p.name, 32);
      if (!name) continue;
      const id = clip(p.id, 64) || newId("prof");
      if (seen.has(id)) continue;
      seen.add(id);
      const avatar = isValidImageDataUrl(p.avatar) ? p.avatar : undefined;
      const pTheme = typeof p.themePreset === "string" && VALID_PRESETS.has(p.themePreset as ThemePresetId) ? (p.themePreset as ThemePresetId) : undefined;
      const pFont = typeof p.fontPreset === "string" && VALID_FONTS.has(p.fontPreset as FontPresetId) ? (p.fontPreset as FontPresetId) : undefined;
      profiles.push({ id, name, avatar, themePreset: pTheme, fontPreset: pFont });
      if (profiles.length >= 12) break;
    }
  } else if (legacyYou || legacyPartner) {
    // Migrate older backups that used preset you/partner fields.
    if (legacyYou) profiles.push({ id: "you", name: legacyYou });
    if (legacyPartner) profiles.push({ id: "partner", name: legacyPartner });
  }

  const rawActiveId = clip(row.activeProfileId, 64);
  const activeProfileId =
    profiles.some((p) => p.id === rawActiveId)
      ? rawActiveId
      : profiles.some((p) => p.id === legacySeat)
        ? legacySeat
        : (profiles[0]?.id ?? "");

  return {
    you: legacyYou,
    partner: legacyPartner,
    seat: legacySeat,
    profiles,
    activeProfileId,
    customLogo: isValidImageDataUrl(row.customLogo) ? row.customLogo : undefined,
    reveal: typeof row.reveal === "boolean" ? row.reveal : true,
    count: validCount,
    questionMode,
    includeIdentification: questionMode === "all" || questionMode === "short",
    folders: [...new Set(strings(row.folders, 24, 40))],
    flaggedIds: [...new Set(strings(row.flaggedIds, 500, 80))],
    readSectionIds: [...new Set(strings(row.readSectionIds, 500, 80))],
    themePreset,
    fontPreset,
    sidebarAutoHide: typeof row.sidebarAutoHide === "boolean" ? row.sidebarAutoHide : defaultSettings.sidebarAutoHide,
    startupAnimation: typeof row.startupAnimation === "boolean" ? row.startupAnimation : defaultSettings.startupAnimation,
    darkMode: typeof row.darkMode === "boolean" ? row.darkMode : defaultSettings.darkMode,
    textSize: typeof row.textSize === "string" && VALID_TEXT_SIZES.has(row.textSize as TextSizeId) ? (row.textSize as TextSizeId) : defaultSettings.textSize,
    cornerStyle: typeof row.cornerStyle === "string" && VALID_CORNERS.has(row.cornerStyle as CornerStyleId) ? (row.cornerStyle as CornerStyleId) : defaultSettings.cornerStyle,
    soundCues: typeof row.soundCues === "boolean" ? row.soundCues : defaultSettings.soundCues,
    soundPack: typeof row.soundPack === "string" && VALID_SOUND_PACKS.has(row.soundPack as SoundPackId) ? (row.soundPack as SoundPackId) : defaultSettings.soundPack,
    soundVolume: typeof row.soundVolume === "number" && Number.isFinite(row.soundVolume) ? Math.max(0, Math.min(100, Math.round(row.soundVolume))) : defaultSettings.soundVolume,
    soundFlip: typeof row.soundFlip === "boolean" ? row.soundFlip : defaultSettings.soundFlip,
    customSounds: (() => {
      const cs = rec(row.customSounds);
      if (!cs) return {} as CustomSounds;
      const out: CustomSounds = {};
      if (isValidAudioDataUrl(cs.correct)) out.correct = cs.correct;
      if (isValidAudioDataUrl(cs.wrong)) out.wrong = cs.wrong;
      if (isValidAudioDataUrl(cs.done)) out.done = cs.done;
      return out;
    })(),
    keybinds: (() => {
      const kb = rec(row.keybinds);
      const out: KeybindMap = { ...DEFAULT_KEYBINDS };
      if (!kb) return out;
      for (const action of Object.keys(DEFAULT_KEYBINDS) as KeybindAction[]) {
        if (typeof kb[action] === "string" && kb[action].length <= 24) {
          out[action] = kb[action] as string;
        }
      }
      return out;
    })(),
    dailyGoal: typeof row.dailyGoal === "number" && row.dailyGoal >= 5 && row.dailyGoal <= 300 ? Math.round(row.dailyGoal) : defaultSettings.dailyGoal,
    quizHotkeys: typeof row.quizHotkeys === "boolean" ? row.quizHotkeys : defaultSettings.quizHotkeys,
    showQuizTopic: typeof row.showQuizTopic === "boolean" ? row.showQuizTopic : defaultSettings.showQuizTopic,
    defaultTimerMinutes: typeof row.defaultTimerMinutes === "number" && [0, 10, 20, 30, 60].includes(row.defaultTimerMinutes) ? row.defaultTimerMinutes : defaultSettings.defaultTimerMinutes,
    autoAdvanceSec: typeof row.autoAdvanceSec === "number" && [0, 1, 2].includes(row.autoAdvanceSec) ? row.autoAdvanceSec : defaultSettings.autoAdvanceSec,
    reduceMotion: typeof row.reduceMotion === "boolean" ? row.reduceMotion : defaultSettings.reduceMotion,
    highContrast: typeof row.highContrast === "boolean" ? row.highContrast : defaultSettings.highContrast,
    readerWidth: row.readerWidth === "focused" ? "focused" : "wide",
    customGreeting: clip(row.customGreeting, 80),
    customColors: toThemeColors(row.customColors),
    folderMeta: (() => {
      const fm = rec(row.folderMeta);
      const out: Record<string, FolderMeta> = {};
      if (!fm) return out;
      for (const [k, v] of Object.entries(fm).slice(0, 48)) {
        const entry = rec(v);
        if (!entry) continue;
        out[clip(k, 40)] = {
          color: typeof entry.color === "string" && HEX_RE.test(entry.color) ? entry.color.toLowerCase() : undefined,
          icon: typeof entry.icon === "string" ? clip(entry.icon, 8) : undefined,
        };
      }
      return out;
    })(),
    questionNotes: (() => {
      const qn = rec(row.questionNotes);
      const out: Record<string, string> = {};
      if (!qn) return out;
      for (const [k, v] of Object.entries(qn).slice(0, 1000)) {
        if (typeof v === "string" && v.trim()) {
          out[clip(k, 80)] = clip(v, 280);
        }
      }
      return out;
    })(),
    readerHighlights: (() => {
      const rh = rec(row.readerHighlights);
      const out: Record<string, ReaderHighlight[]> = {};
      if (!rh) return out;
      for (const [deckId, listRaw] of Object.entries(rh).slice(0, 120)) {
        if (!Array.isArray(listRaw)) continue;
        const clean: ReaderHighlight[] = [];
        for (const item of listRaw.slice(0, 60)) {
          const entry = rec(item);
          if (!entry) continue;
          const text = clip(entry.text, 280);
          if (!text) continue;
          const colorRaw = entry.color;
          const color = colorRaw === "sage" || colorRaw === "rose" ? colorRaw : "amber";
          clean.push({
            id: clip(entry.id, 64) || newId("hl"),
            text,
            color,
            note: typeof entry.note === "string" && entry.note.trim() ? clip(entry.note, 220) : undefined,
            createdAt: typeof entry.createdAt === "number" ? entry.createdAt : Date.now(),
          });
        }
        if (clean.length > 0) out[clip(deckId, 80)] = clean;
      }
      return out;
    })(),
    lastBackupAt: typeof row.lastBackupAt === "number" ? row.lastBackupAt : undefined,
    hasSeenTutorial: typeof row.hasSeenTutorial === "boolean" ? row.hasSeenTutorial : defaultSettings.hasSeenTutorial,
    confidenceRating: typeof row.confidenceRating === "boolean" ? row.confidenceRating : defaultSettings.confidenceRating,
    strikeThroughChoices: typeof row.strikeThroughChoices === "boolean" ? row.strikeThroughChoices : defaultSettings.strikeThroughChoices,
    typoTolerantId: typeof row.typoTolerantId === "boolean" ? row.typoTolerantId : defaultSettings.typoTolerantId,
    readerHotkeys: typeof row.readerHotkeys === "boolean" ? row.readerHotkeys : defaultSettings.readerHotkeys,
    showHintsInQuiz: typeof row.showHintsInQuiz === "boolean" ? row.showHintsInQuiz : defaultSettings.showHintsInQuiz,
    comboEffects: typeof row.comboEffects === "boolean" ? row.comboEffects : defaultSettings.comboEffects,
    ambientKind: typeof row.ambientKind === "string" && VALID_AMBIENT.has(row.ambientKind as AmbientKind) ? (row.ambientKind as AmbientKind) : defaultSettings.ambientKind,
    ambientVolume: typeof row.ambientVolume === "number" && Number.isFinite(row.ambientVolume) ? Math.max(0, Math.min(100, Math.round(row.ambientVolume))) : defaultSettings.ambientVolume,
    ambientTrackId: typeof row.ambientTrackId === "string" && row.ambientTrackId.trim() ? clip(row.ambientTrackId, 80) : undefined,
    miniMode: typeof row.miniMode === "boolean" ? row.miniMode : defaultSettings.miniMode,
  };
}
