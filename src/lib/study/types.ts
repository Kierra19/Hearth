export type QuestionType = "mcq" | "tf" | "short";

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
  themePreset: "hearth",
  customColors: { ...defaultThemeColors },
};

export type View = "library" | "read" | "quiz" | "scores" | "settings";

export const QUIZ_LENGTHS = [10, 20, 50, 100, 150] as const;

export const MAX_SEND = 250_000;
export const MAX_QUESTIONS = 400;
export const MAX_SECTIONS = 24;
