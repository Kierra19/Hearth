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

export type ThemePresetId = "hearth" | "hof" | "dottore" | "sage" | "midnight" | "custom";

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
  reveal: boolean;
  count: number;
  questionMode: QuestionMode;
  includeIdentification: boolean;
  folders: string[];
  themePreset: ThemePresetId;
  customColors: ThemeColors;
};

export const defaultThemeColors: ThemeColors = {
  paper: "#f3eee6",
  sheet: "#fbf7f0",
  ink: "#221e1a",
  cover: "#2a2420",
  accent: "#9a4318",
};

export const defaultSettings: Settings = {
  you: "Drei",
  partner: "Nikki",
  seat: "you",
  reveal: true,
  count: 20,
  questionMode: "mcq-tf",
  includeIdentification: false,
  folders: [],
  themePreset: "hearth",
  customColors: { ...defaultThemeColors },
};

export type View = "library" | "read" | "quiz" | "scores" | "settings";

export const QUIZ_LENGTHS = [10, 20, 50, 100, 150] as const;

export const MAX_SEND = 250_000;
export const MAX_QUESTIONS = 400;
export const MAX_SECTIONS = 24;
