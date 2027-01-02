import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, HelpCircle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/hearth/ui";

export type TutorialStep = {
  title: string;
  body: string;
  tip?: string;
};

export const FULL_TOUR_STEPS: TutorialStep[] = [
  {
    title: "Welcome to Hearth",
    body: "Hearth is your 100% offline study desk. Everything — decks, highlights, scores, and audio — stays right on this PC.",
    tip: "Need to exit this tour early? Click the dimmed background 5 times.",
  },
  {
    title: "Desk & Folders",
    body: "Drop notes or a quiz JSON on the Desk. Every new deck asks which folder it belongs in, and you can drag decks straight onto folder pills or select multiple to bulk-move/delete.",
  },
  {
    title: "Folder-First Reading",
    body: "Read opens on your Folders overview. Pick a folder to browse its topics, highlight key lines with margin notes, mark sections Read, or export a printable Cram Sheet.",
  },
  {
    title: "Smart Quizzes & Modes",
    body: "In Quiz setup, mix 2+ folders for cumulative exams, use the searchable Topic/Folder dropdown, try Time Attack (60 min cap + 10–30s shot clock), or hit Weak Spots to drill slipping topics.",
  },
  {
    title: "Settings & ? Guides",
    body: "Extra tools like Confidence Rating, Choice Strike-through, Typo Tolerance, Reader Hotkeys, Ambient Audio, and Mini-Window mode live in Settings. Every toggle has a small ? button for a quick guide.",
  },
];

export const FEATURE_TUTORIALS: Record<string, TutorialStep[]> = {
  confidenceRating: [
    {
      title: "Confidence Rating",
      body: "Adds two subtle pills — Sure and Guessed — right next to Check/Submit during quizzes. Ignore them anytime (defaults to Sure).",
      tip: "At the end of a round, you'll see a 'Lucky guesses' count with a one-click Retry lucky guesses button.",
    },
  ],
  strikeThroughChoices: [
    {
      title: "Strike-Through Choices",
      body: "Right-click any MCQ option (or click the small eye/line button beside it) to cross out answers you know are wrong while narrowing down the best choice.",
    },
  ],
  typoTolerantId: [
    {
      title: "Typo-Tolerant Identification",
      body: "Lets minor 1–2 letter typos pass on longer typed Identification answers (like 'mitochondria' vs 'mitocondria') so fat-finger mistakes don't wreck your score.",
    },
  ],
  readerHotkeys: [
    {
      title: "Reader Keyboard Navigation",
      body: "Turn this on to jump between sections with J / K, mark the current section done with M, and focus Reader search with /.",
      tip: "Off by default so accidental keystrokes won't scroll you around while reading.",
    },
  ],
  showHintsInQuiz: [
    {
      title: "Personal Notes & Hints",
      body: "Tap + Note right after revealing any answer (or in the Reader Question bank) to save a 1-line memory hook. When enabled, a subtle Hint pill appears whenever that question returns.",
    },
  ],
  comboEffects: [
    {
      title: "Combo / Fever Effects",
      body: "Rewards hot streaks! At 5, 10, and 15 correct answers in a row, Hearth gives a subtle warm border glow and gently steps up the synth chime pitch.",
    },
  ],
  ambientAudio: [
    {
      title: "Ambient Focus Audio",
      body: "Play built-in Web Audio rain, brown noise, or cozy crackle (0 MB used), or upload your own ambient tracks into the dedicated 15 MB IndexedDB audio pool.",
      tip: "Sound effects have their own separate 15 MB pool — keeping total storage well under your 300 MB cap.",
    },
  ],
  miniMode: [
    {
      title: "Compact Mini-Window Mode",
      body: "Tightens padding, hides extra chrome, and switches to a focused single-column card layout so you can park Hearth neatly beside your PDF notes.",
    },
  ],
  weakSpots: [
    {
      title: "Smart Weak Spots",
      body: "Scans your recent attempts for topics where your accuracy is slipping and launches a targeted quiz round covering just those areas in one click.",
    },
  ],
  timeAttack: [
    {
      title: "Time Attack Mode",
      body: "Combines a 60-minute overall session cap with a 10–30 second per-question shot clock. When the shot clock hits zero, the question advances automatically.",
    },
  ],
  multiFolder: [
    {
      title: "Multi-Folder Quiz Mixing",
      body: "Inside the searchable Topic/Folder dropdown, tick checkboxes on 2 or more folders to build cumulative mock exams across multiple lessons.",
    },
  ],
  bulkManage: [
    {
      title: "Bulk Move & Bulk Delete",
      body: "Click Select on the Desk to pick multiple decks at once — move them all into a folder or clean up old semesters together.",
    },
  ],
  highlights: [
    {
      title: "Highlights & Margin Notes",
      body: "Select text inside a Reader section (or click Highlight) to save a color-coded excerpt with an optional personal note attached right beneath the section.",
    },
  ],
  cramSheet: [
    {
      title: "Printable Cram Sheet",
      body: "Exports just the Remember callouts and key bullet points of a deck or whole folder as a compact 2-column printable HTML cheat sheet.",
    },
  ],
  folderCustomize: [
    {
      title: "Folder Rename, Color & Icon",
      body: "Rename any folder inline without moving decks, and tag it with a color dot or emoji so your Desk and Folders view scan instantly.",
    },
  ],
  summaryCard: [
    {
      title: "Shareable Summary Card",
      body: "At the end of any quiz round, download a clean local scorecard image (SVG) with your score, accuracy, time, best streak, and lucky guesses.",
    },
  ],
};

export function TutorialButton({
  onClick,
  label = "Tutorial for this feature",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      title={label}
      aria-label={label}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-muted transition-colors hover:border-accent hover:text-accent"
    >
      <HelpCircle className="size-3.5" aria-hidden="true" />
    </button>
  );
}

export function OnboardingPrompt({
  onStart,
  onSkip,
}: {
  onStart: () => void;
  onSkip: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cover/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hearth-onboarding-title"
    >
      <div className="flex w-full max-w-md flex-col gap-5 rounded-2xl border border-line bg-sheet p-6 text-ink shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-paper text-accent">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-accent">Quick start</p>
            <h2 id="hearth-onboarding-title" className="font-serif text-2xl text-ink">
              Want a quick tour?
            </h2>
          </div>
        </div>
        <p className="text-sm text-muted">
          Take a 30-second guided walkthrough of your Desk, Folders, Reading highlights, and Quiz modes — or skip straight in and replay it anytime in Settings.
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" onClick={onSkip}>
            Skip for now
          </Button>
          <Button onClick={onStart}>Take the quick tour</Button>
        </div>
      </div>
    </div>
  );
}

export function TutorialOverlay({
  title,
  steps,
  onClose,
}: {
  title?: string;
  steps: TutorialStep[];
  onClose: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [exitTaps, setExitTaps] = useState(0);

  useEffect(() => {
    setStepIndex(0);
    setExitTaps(0);
  }, [steps]);

  // Reset exit tap counter after 3.5s of inactivity
  useEffect(() => {
    if (exitTaps === 0) return;
    const id = window.setTimeout(() => setExitTaps(0), 3500);
    return () => window.clearTimeout(id);
  }, [exitTaps]);

  // Block keyboard interaction outside the tutorial while active
  useEffect(() => {
    function blockKeys(event: KeyboardEvent) {
      if (event.key === "ArrowRight" && stepIndex < steps.length - 1) {
        event.preventDefault();
        event.stopPropagation();
        setStepIndex((i) => i + 1);
      } else if (event.key === "ArrowLeft" && stepIndex > 0) {
        event.preventDefault();
        event.stopPropagation();
        setStepIndex((i) => i - 1);
      } else if (event.key !== "Tab") {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("keydown", blockKeys, true);
    return () => window.removeEventListener("keydown", blockKeys, true);
  }, [stepIndex, steps.length]);

  const current = steps[stepIndex] ?? steps[0];
  if (!current) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= steps.length - 1;
  const remaining = Math.max(0, 5 - exitTaps);

  function handleBackdropClick() {
    const next = exitTaps + 1;
    if (next >= 5) {
      onClose();
    } else {
      setExitTaps(next);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-cover/80 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? current.title}
      onClick={handleBackdropClick}
    >
      {/* Subtle 5-tap exit counter when user taps dimmed area */}
      {exitTaps >= 1 ? (
        <div
          className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-line bg-sheet px-4 py-1.5 text-xs font-medium text-ink shadow-lg"
          aria-live="polite"
        >
          Click {remaining} more time{remaining === 1 ? "" : "s"} to leave tutorial
        </div>
      ) : null}

      <div
        className="flex w-full max-w-md flex-col gap-4 rounded-2xl border-2 border-accent bg-sheet p-6 text-ink shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-accent">
              {title ? `${title} · ` : ""}Step {stepIndex + 1} of {steps.length}
            </p>
            <h2 className="mt-1 font-serif text-2xl text-ink">{current.title}</h2>
          </div>
          {steps.length === 1 ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tutorial"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-paper hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <p className="text-sm leading-relaxed text-ink">{current.body}</p>

        {current.tip ? (
          <p className="rounded-xl border border-line bg-paper px-3 py-2 text-xs text-muted">
            {current.tip}
          </p>
        ) : null}

        {steps.length > 1 ? (
          <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
            {steps.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  idx <= stepIndex ? "bg-accent" : "bg-line"
                }`}
              />
            ))}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-muted">
            {steps.length > 1 ? "Click dimmed screen 5× to exit" : "Locked tutorial view"}
          </p>
          <div className="flex items-center gap-2">
            {!isFirst ? (
              <Button variant="ghost" onClick={() => setStepIndex((i) => i - 1)}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </Button>
            ) : null}
            {isLast ? (
              <Button onClick={onClose}>
                <Check className="size-4" aria-hidden="true" />
                Got it
              </Button>
            ) : (
              <Button onClick={() => setStepIndex((i) => i + 1)}>
                Next
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
