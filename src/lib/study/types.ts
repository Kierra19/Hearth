import type { KeybindMap } from "@/lib/study/keys";
import { DEFAULT_KEYBINDS } from "@/lib/study/keys";
import type { AmbientKind } from "@/lib/study/ambient";
import type { CustomSounds, SoundPackId } from "@/lib/study/sound";

export type QuestionType = "mcq" | "tf" | "short";

export type QuestionMode = "mcq-tf" | "all" | "mcq" | "tf" | "short";

export const QUESTION_MODES: { id: QuestionMode; label: string; hint: string }[] = [
  { id: "mcq-tf", label: "Mixed (MCQ + True/False)", hint: "Default — skips identification items" },
  { id: "all", label: "Mixed (All types)", hint: "MCQ, True/False, and identification recall" },
  { id: "mcq", label: "Multiple choice only", hint: "4-option choice questions only" },
  { id: "tf", label: "True / False only", hint: "Statement judgment questions only" },
  { id: "short", label: "Identification only", hint: "Typed short-answer recall only" },
];

export type Question = {
  id: string;
  type: QuestionType;
  topic: string;
  prompt: string;
  choices: string[];
  answer: string;
  explanation: string;
};

export type Section = {
  id: string;
  heading: string;
  summary: string;
  points: string[];
  remember: string;
};

export type Deck = {
  id: string;
  title: string;
  subject: string;
  folder?: string;
  overview: string;
  sourceName: string;
  createdAt: number;
  updatedAt: number;
  sections: Section[];
  questions: Question[];
};

export type AnswerRecord = {
  questionId: string;
  given: string;
  correct: boolean;
  confidence?: "sure" | "guessed";
};

export type FolderMeta = {
  color?: string;
  icon?: string;
};

export type ReaderHighlight = {
  id: string;
  text: string;
  color: "amber" | "sage" | "rose";
  note?: string;
  createdAt: number;
};

export type Attempt = {
  id: string;
  deckId: string;
  deckTitle: string;
  seat: string;
  startedAt: number;
  finishedAt: number;
  score: number;
  total: number;
  answers: AnswerRecord[];
};

export type Seat = "you" | "partner";

export type TextSizeId = "compact" | "default" | "large";

export type CornerStyleId = "sharp" | "soft" | "round";

export type Profile = {
  id: string;
  name: string;
  avatar?: string;
  themePreset?: ThemePresetId;
  fontPreset?: FontPresetId;
};

export type ThemePresetId = "mono" | "hearth" | "hof" | "dottore" | "sage" | "midnight" | "custom";

export type FontPresetId = "system" | "editorial" | "modern" | "classic" | "mono" | "warm";

export type ThemeColors = {
  paper: string;
  sheet: string;
  ink: string;
  cover: string;
  accent: string;
};

export type Settings = {
  you: string;
  partner: string;
  seat: Seat;
  profiles: Profile[];
  activeProfileId: string;
  customLogo?: string;
  reveal: boolean;
  count: number;
  questionMode: QuestionMode;
  includeIdentification: boolean;
  folders: string[];
  flaggedIds: string[];
  readSectionIds: string[];
  themePreset: ThemePresetId;
  fontPreset: FontPresetId;
  sidebarAutoHide: boolean;
  startupAnimation: boolean;
  darkMode: boolean;
  textSize: TextSizeId;
  cornerStyle: CornerStyleId;
  soundCues: boolean;
  soundPack: SoundPackId;
  soundVolume: number;
  soundFlip: boolean;
  customSounds: CustomSounds;
  keybinds: KeybindMap;
  dailyGoal: number;
  quizHotkeys: boolean;
  showQuizTopic: boolean;
  defaultTimerMinutes: number;
  autoAdvanceSec: number;
  reduceMotion: boolean;
  highContrast: boolean;
  readerWidth: "focused" | "wide";
  customGreeting: string;
  customColors: ThemeColors;
  // v1.1.1 additions
  folderMeta: Record<string, FolderMeta>;
  questionNotes: Record<string, string>;
  readerHighlights: Record<string, ReaderHighlight[]>;
  lastBackupAt?: number;
  hasSeenTutorial: boolean;
  confidenceRating: boolean;
  strikeThroughChoices: boolean;
  typoTolerantId: boolean;
  readerHotkeys: boolean;
  showHintsInQuiz: boolean;
  comboEffects: boolean;
  ambientKind: AmbientKind;
  ambientVolume: number;
  ambientTrackId?: string;
  miniMode: boolean;
};

export const defaultThemeColors: ThemeColors = {
  paper: "#ffffff",
  sheet: "#f5f5f5",
  ink: "#111111",
  cover: "#0a0a0a",
  accent: "#111111",
};

export const defaultSettings: Settings = {
  you: "",
  partner: "",
  seat: "you",
  profiles: [],
  activeProfileId: "",
  customLogo: undefined,
  reveal: true,
  count: 20,
  questionMode: "mcq-tf",
  includeIdentification: false,
  folders: [],
  flaggedIds: [],
  readSectionIds: [],
  themePreset: "mono",
  fontPreset: "system",
  sidebarAutoHide: true,
  startupAnimation: true,
  darkMode: false,
  textSize: "default",
  cornerStyle: "soft",
  soundCues: false,
  soundPack: "chime",
  soundVolume: 70,
  soundFlip: true,
  customSounds: {},
  keybinds: { ...DEFAULT_KEYBINDS },
  dailyGoal: 20,
  quizHotkeys: true,
  showQuizTopic: true,
  defaultTimerMinutes: 0,
  autoAdvanceSec: 0,
  reduceMotion: false,
  highContrast: false,
  readerWidth: "wide",
  customGreeting: "",
  customColors: { ...defaultThemeColors },
  folderMeta: {},
  questionNotes: {},
  readerHighlights: {},
  lastBackupAt: undefined,
  hasSeenTutorial: false,
  confidenceRating: false,
  strikeThroughChoices: false,
  typoTolerantId: false,
  readerHotkeys: false,
  showHintsInQuiz: true,
  comboEffects: true,
  ambientKind: "off",
  ambientVolume: 35,
  ambientTrackId: undefined,
  miniMode: false,
};

export type View = "library" | "read" | "quiz" | "scores" | "settings";

export const QUIZ_LENGTHS = [10, 20, 50, 100, 150] as const;

export const MAX_SEND = 250_000;
export const MAX_QUESTIONS = 400;
export const MAX_SECTIONS = 24;
