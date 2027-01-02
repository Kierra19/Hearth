import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Download,
  Highlighter,
  MessageSquarePlus,
  Printer,
  FileText,
  Folder,
  Layers,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { cramSheetHtml, deckJson, downloadText, reviewerHtml, slug } from "@/lib/study/export-html";
import type { Question, QuestionType } from "@/lib/study/types";
import { MAX_QUESTIONS } from "@/lib/study/types";
import { useStudy } from "@/components/hearth/study-context";
import { TutorialButton } from "@/components/hearth/tutorial";
import { Button, fieldClass } from "@/components/hearth/ui";

function makeQuestionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

type QuestionDraft = {
  id?: string;
  type: QuestionType;
  topic: string;
  prompt: string;
  choicesText: string;
  answer: string;
  explanation: string;
};

function draftFromQuestion(q: Question): QuestionDraft {
  return {
    id: q.id,
    type: q.type,
    topic: q.topic,
    prompt: q.prompt,
    choicesText: q.type === "mcq" ? q.choices.join("\n") : "",
    answer: q.answer,
    explanation: q.explanation,
  };
}

function emptyDraft(): QuestionDraft {
  return {
    type: "mcq",
    topic: "General",
    prompt: "",
    choicesText: "",
    answer: "",
    explanation: "",
  };
}

export function Reader() {
  const study = useStudy();
  const deck = study.active;

  const [query, setQuery] = useState("");
  const [activeSectionId, setActiveSectionId] = useState<string>("");
  const [editingHeader, setEditingHeader] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [subjectDraft, setSubjectDraft] = useState("");
  const [editingQuestion, setEditingQuestion] = useState<QuestionDraft | null>(null);
  const [addingQuestion, setAddingQuestion] = useState<QuestionDraft | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [hlOpen, setHlOpen] = useState(false);
  const [hlText, setHlText] = useState("");
  const [hlNote, setHlNote] = useState("");
  const [hlColor, setHlColor] = useState<"amber" | "sage" | "rose">("amber");
  const [noteEditId, setNoteEditId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuery("");
    setEditingHeader(false);
    setEditingQuestion(null);
    setAddingQuestion(null);
    setEditorError(null);
  }, [deck?.id]);

  useEffect(() => {
    if (study.readerShowFolders) {
      setOpenFolder(null);
    }
  }, [study.readerShowFolders]);

  const folderGroups = useMemo(() => {
    const names = new Set<string>(study.settings.folders ?? []);
    const byFolder = new Map<string, typeof study.decks>();
    const unfiled: typeof study.decks = [];
    for (const item of study.decks) {
      if (item.folder) {
        names.add(item.folder);
        const list = byFolder.get(item.folder) ?? [];
        list.push(item);
        byFolder.set(item.folder, list);
      } else {
        unfiled.push(item);
      }
    }
    const folders = [...names].sort((a, b) => a.localeCompare(b)).map((name) => {
      const decks = byFolder.get(name) ?? [];
      return {
        name,
        decks,
        deckCount: decks.length,
        questionCount: decks.reduce((sum, d) => sum + d.questions.length, 0),
      };
    });
    return {
      folders,
      unfiled,
      unfiledQuestions: unfiled.reduce((sum, d) => sum + d.questions.length, 0),
    };
  }, [study.decks, study.settings.folders]);

  const readSet = useMemo(
    () => new Set(study.settings.readSectionIds ?? []),
    [study.settings.readSectionIds],
  );

  // Scroll-spy for the sticky Contents rail
  useEffect(() => {
    if (!deck || deck.sections.length === 0) return;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const top = visible[0]?.target.id.replace(/^sec-/, "");
        if (top) setActiveSectionId(top);
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: [0, 0.25, 0.6] },
    );
    for (const section of deck.sections) {
      const el = document.getElementById(`sec-${section.id}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [deck?.id, deck?.sections.length]);


  useEffect(() => {
    if (!study.settings.readerHotkeys || study.readerShowFolders || !deck) return;
    const currentDeck = deck;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (currentDeck.sections.length === 0) return;
      const key = event.key.toLowerCase();
      if (key === "j" || key === "k") {
        event.preventDefault();
        const currentIdx = Math.max(0, currentDeck.sections.findIndex((s) => s.id === activeSectionId));
        const nextIdx =
          key === "j"
            ? Math.min(currentDeck.sections.length - 1, currentIdx + 1)
            : Math.max(0, currentIdx - 1);
        const nextSec = currentDeck.sections[nextIdx];
        if (nextSec) {
          setActiveSectionId(nextSec.id);
          document.getElementById(`sec-${nextSec.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (key === "m") {
        event.preventDefault();
        const id = activeSectionId || currentDeck.sections[0]?.id;
        if (id) study.toggleSectionRead(id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [study.settings.readerHotkeys, study.readerShowFolders, deck, activeSectionId, study.toggleSectionRead]);

  const normalizedQuery = query.trim().toLowerCase();

  const visibleSections = useMemo(() => {
    if (!deck) return [];
    if (!normalizedQuery) return deck.sections;
    return deck.sections.filter(
      (section) =>
        section.heading.toLowerCase().includes(normalizedQuery) ||
        section.summary.toLowerCase().includes(normalizedQuery) ||
        section.remember.toLowerCase().includes(normalizedQuery) ||
        section.points.some((p) => p.toLowerCase().includes(normalizedQuery)),
    );
  }, [deck, normalizedQuery]);

  const visibleQuestions = useMemo(() => {
    if (!deck) return [];
    if (!normalizedQuery) return deck.questions;
    return deck.questions.filter(
      (q) =>
        q.topic.toLowerCase().includes(normalizedQuery) ||
        q.prompt.toLowerCase().includes(normalizedQuery) ||
        q.answer.toLowerCase().includes(normalizedQuery) ||
        q.explanation.toLowerCase().includes(normalizedQuery) ||
        q.choices.some((c) => c.toLowerCase().includes(normalizedQuery)),
    );
  }, [deck, normalizedQuery]);

  if (study.readerShowFolders || !deck) {
    if (study.decks.length === 0) {
      return (
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <h1 className="font-serif text-4xl text-ink">Nothing to read yet.</h1>
          <p className="text-muted">Drop notes or import a deck from the desk to start organizing folders.</p>
          <Button variant="ghost" className="self-start" onClick={() => study.setView("library")}>
            Back to the desk
          </Button>
        </div>
      );
    }

    if (openFolder !== null) {
      const isUnfiled = openFolder === "__unfiled__";
      const folderDecks = isUnfiled
        ? folderGroups.unfiled
        : folderGroups.folders.find((f) => f.name === openFolder)?.decks ?? [];
      const heading = isUnfiled ? "Unfiled" : openFolder;
      return (
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <header className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setOpenFolder(null)}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              All folders
            </button>
            <h1 className="font-serif text-4xl text-ink">{heading}</h1>
            <p className="text-sm text-muted">
              {folderDecks.length} topic{folderDecks.length === 1 ? "" : "s"} in this folder. Pick one to open the reviewer.
            </p>
          </header>

          {folderDecks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-sheet px-4 py-6 text-sm text-muted">
              This folder has no topics yet. Add or move a deck from the Desk.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {folderDecks.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => study.openDeck(item.id, "read")}
                    className="flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-line bg-sheet p-5 text-left transition-colors hover:border-accent"
                  >
                    <span className="flex size-10 items-center justify-center rounded-xl bg-paper text-accent">
                      <FileText className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs text-muted">{item.subject}</p>
                      <h2 className="mt-0.5 font-serif text-xl text-ink">{item.title}</h2>
                      <p className="mt-1 text-xs text-muted">
                        {item.sections.length} section{item.sections.length === 1 ? "" : "s"} · {item.questions.length} question{item.questions.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted">Reading</p>
          <h1 className="font-serif text-4xl text-ink md:text-5xl">Folders</h1>
          <p className="max-w-xl text-base text-muted">
            Pick a folder to browse the topics inside it, then open any topic to read or quiz.
          </p>
        </header>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {folderGroups.folders.map((folder) => (
            <li key={folder.name}>
              <button
                type="button"
                onClick={() => setOpenFolder(folder.name)}
                className="flex h-full w-full flex-col items-start gap-4 rounded-2xl border border-line bg-sheet p-5 text-left transition-colors hover:border-accent"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-paper text-accent">
                  {study.settings.folderMeta?.[folder.name]?.icon ? (
                    <span className="text-xl" aria-hidden="true">{study.settings.folderMeta[folder.name]!.icon}</span>
                  ) : (
                    <Folder
                      className="size-5"
                      style={study.settings.folderMeta?.[folder.name]?.color ? { color: study.settings.folderMeta[folder.name]!.color } : undefined}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <div className="w-full min-w-0">
                  <h2 className="truncate font-serif text-2xl text-ink">{folder.name}</h2>
                  <p className="mt-1 text-sm tabular-nums text-muted">
                    {folder.deckCount} topic{folder.deckCount === 1 ? "" : "s"} · {folder.questionCount} question{folder.questionCount === 1 ? "" : "s"}
                  </p>
                  {(() => {
                    const totalSecs = folder.decks.reduce((s, d) => s + d.sections.length, 0);
                    if (totalSecs === 0) return null;
                    const readSecs = folder.decks.reduce((s, d) => s + d.sections.filter((sec) => readSet.has(sec.id)).length, 0);
                    const pct = Math.round((readSecs / totalSecs) * 100);
                    return (
                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] tabular-nums text-muted">{pct}%</span>
                      </div>
                    );
                  })()}
                </div>
              </button>
            </li>
          ))}

          {folderGroups.unfiled.length > 0 ? (
            <li>
              <button
                type="button"
                onClick={() => setOpenFolder("__unfiled__")}
                className="flex h-full w-full flex-col items-start gap-4 rounded-2xl border border-dashed border-line bg-sheet/80 p-5 text-left transition-colors hover:border-accent"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-paper text-muted">
                  <Folder className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl text-ink">Unfiled</h2>
                  <p className="mt-1 text-sm tabular-nums text-muted">
                    {folderGroups.unfiled.length} topic{folderGroups.unfiled.length === 1 ? "" : "s"} · {folderGroups.unfiledQuestions} question{folderGroups.unfiledQuestions === 1 ? "" : "s"}
                  </p>
                </div>
              </button>
            </li>
          ) : null}
        </ul>
      </div>
    );
  }

  const readCount = deck.sections.filter((s) => readSet.has(s.id)).length;

  async function saveHeader() {
    if (!deck) return;
    const title = titleDraft.trim().slice(0, 80) || deck.title;
    const subject = subjectDraft.trim().slice(0, 40) || deck.subject;
    await study.updateDeck({ ...deck, title, subject });
    setEditingHeader(false);
    study.setNotice("Updated deck details.");
  }

  function buildQuestionFromDraft(draft: QuestionDraft): Question | string {
    const prompt = draft.prompt.trim().slice(0, 400);
    if (prompt.length < 4) return "Question prompt needs at least 4 characters.";
    const topic = draft.topic.trim().slice(0, 40) || "General";
    const explanation = draft.explanation.trim().slice(0, 400);

    if (draft.type === "tf") {
      const answer = draft.answer === "False" ? "False" : "True";
      return {
        id: draft.id ?? makeQuestionId(),
        type: "tf",
        topic,
        prompt,
        choices: ["True", "False"],
        answer,
        explanation,
      };
    }

    if (draft.type === "short") {
      const answer = draft.answer.trim().slice(0, 240);
      if (!answer) return "Enter the expected answer.";
      return {
        id: draft.id ?? makeQuestionId(),
        type: "short",
        topic,
        prompt,
        choices: [],
        answer,
        explanation,
      };
    }

    const choices = draft.choicesText
      .split(/\r?\n/)
      .map((line) => line.trim().slice(0, 180))
      .filter(Boolean)
      .slice(0, 6);
    if (choices.length < 2) return "Enter at least 2 choices (one per line).";
    const answerRaw = draft.answer.trim();
    const matched = choices.find((c) => c.toLowerCase() === answerRaw.toLowerCase());
    if (!matched) return "Correct answer must match one of the choices above.";
    return {
      id: draft.id ?? makeQuestionId(),
      type: "mcq",
      topic,
      prompt,
      choices,
      answer: matched,
      explanation,
    };
  }

  async function saveEditedQuestion() {
    if (!deck || !editingQuestion) return;
    const built = buildQuestionFromDraft(editingQuestion);
    if (typeof built === "string") {
      setEditorError(built);
      return;
    }
    setEditorError(null);
    const nextQuestions = deck.questions.map((q) => (q.id === built.id ? built : q));
    await study.updateDeck({ ...deck, questions: nextQuestions });
    setEditingQuestion(null);
    study.setNotice("Saved question edit.");
  }

  async function saveNewQuestion() {
    if (!deck || !addingQuestion) return;
    if (deck.questions.length >= MAX_QUESTIONS) {
      setEditorError(`This deck is full (${MAX_QUESTIONS} questions).`);
      return;
    }
    const built = buildQuestionFromDraft(addingQuestion);
    if (typeof built === "string") {
      setEditorError(built);
      return;
    }
    setEditorError(null);
    await study.updateDeck({ ...deck, questions: [...deck.questions, built] });
    setAddingQuestion(null);
    study.setNotice("Added new question.");
  }

  async function removeQuestion(id: string) {
    if (!deck) return;
    await study.updateDeck({ ...deck, questions: deck.questions.filter((q) => q.id !== id) });
    if (editingQuestion?.id === id) setEditingQuestion(null);
    study.setNotice("Removed question from this deck.");
  }

  return (
    <div className={`mx-auto grid w-full gap-8 lg:grid-cols-[minmax(0,1fr)_250px] ${study.settings.readerWidth === "focused" ? "max-w-4xl" : "max-w-6xl"}`}>
      <article className="flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-3">
          {editingHeader ? (
            <form
              className="flex flex-col gap-3 rounded-2xl border border-accent bg-sheet p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void saveHeader();
              }}
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Subject
                <input
                  value={subjectDraft}
                  onChange={(event) => setSubjectDraft(event.target.value)}
                  maxLength={40}
                  className={fieldClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Title
                <input
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  maxLength={80}
                  className={fieldClass}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit">
                  <Check className="size-4" aria-hidden="true" />
                  Save details
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditingHeader(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted">
                  <button
                    type="button"
                    onClick={() => {
                      if (deck.folder) setOpenFolder(deck.folder);
                      study.showReaderFolders();
                    }}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    Folders
                  </button>
                  <span aria-hidden="true">/</span>
                  <span>{deck.folder ?? deck.subject}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(deck.title);
                    setSubjectDraft(deck.subject);
                    setEditingHeader(true);
                  }}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-sheet px-3 text-xs text-muted hover:border-accent hover:text-ink"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Edit title
                </button>
              </div>
              <h1 className="font-serif text-4xl text-ink md:text-5xl">{deck.title}</h1>
            </>
          )}
          <p className="text-lg text-ink">{deck.overview}</p>
          <p className="text-sm text-muted">From {deck.sourceName}. Saved offline on this device.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => study.openDeck(deck.id, "quiz")}>Quiz this</Button>
            <Button
              variant="ghost"
              disabled={deck.questions.length === 0}
              onClick={() =>
                study.launchQuiz({ deckId: deck.id, mode: "set", format: "flashcards" })
              }
            >
              <Layers className="size-4" aria-hidden="true" />
              Flashcards
            </Button>
            <Button
              variant="ghost"
              disabled={Boolean(study.busy) || deck.questions.length >= MAX_QUESTIONS}
              onClick={() => void study.addQuestions(deck.id)}
            >
              <Plus className="size-4" aria-hidden="true" />
              {study.busy ? "Building…" : "More questions"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const filename = `${slug(deck.title)}.json`;
                void downloadText(filename, deckJson(deck), "application/json")
                  .then((outcome) => {
                    if (outcome === "saved") study.setNotice(`Saved ${filename}.`);
                  })
                  .catch(() => study.setNotice("Could not save that deck JSON."));
              }}
            >
              <Share2 className="size-4" aria-hidden="true" />
              Export deck JSON
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const filename = `${slug(deck.title)}-reviewer.html`;
                void downloadText(filename, reviewerHtml(deck), "text/html")
                  .then((outcome) => {
                    if (outcome === "saved") study.setNotice(`Saved ${filename}.`);
                  })
                  .catch(() => study.setNotice("Could not save that HTML reviewer."));
              }}
            >
              <Download className="size-4" aria-hidden="true" />
              Download HTML reviewer
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const filename = `${slug(deck.title)}-cram-sheet.html`;
                void downloadText(filename, cramSheetHtml(deck.title, [deck]), "text/html")
                  .then((outcome) => {
                    if (outcome === "saved") study.setNotice(`Saved ${filename}.`);
                  })
                  .catch(() => study.setNotice("Could not save cram sheet."));
              }}
            >
              <Printer className="size-4" aria-hidden="true" />
              Cram sheet
            </Button>
            <TutorialButton onClick={() => study.openFeatureTutorial("cramSheet", "Printable Cram Sheet")} />
            <Button
              variant={hlOpen ? "primary" : "ghost"}
              onClick={() => {
                const sel = typeof window !== "undefined" ? window.getSelection()?.toString().trim() ?? "" : "";
                if (sel) setHlText(sel.slice(0, 280));
                setHlOpen((open) => !open);
              }}
            >
              <Highlighter className="size-4" aria-hidden="true" />
              Highlights ({(study.settings.readerHighlights?.[deck.id] ?? []).length})
            </Button>
            <TutorialButton onClick={() => study.openFeatureTutorial("highlights", "Highlights & Margin Notes")} />
          </div>
          <div className="relative pt-1">
            <Search
              className="pointer-events-none absolute left-3 top-[calc(50%+2px)] size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search notes & question bank…"
              aria-label="Search reviewer and question bank"
              className={`${fieldClass} pl-9 pr-9`}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-[calc(50%+2px)] -translate-y-1/2 rounded-full p-1 text-muted hover:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          {normalizedQuery ? (
            <p className="text-xs text-muted">
              Showing {visibleSections.length} of {deck.sections.length} section
              {deck.sections.length === 1 ? "" : "s"} · {visibleQuestions.length} of{" "}
              {deck.questions.length} question{deck.questions.length === 1 ? "" : "s"}
            </p>
          ) : null}
        </header>

        {hlOpen ? (
          <section className="flex flex-col gap-3 rounded-2xl border border-accent bg-sheet p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">Highlights & margin notes</p>
              <button
                type="button"
                onClick={() => setHlOpen(false)}
                aria-label="Close highlights"
                className="text-muted hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const clean = hlText.trim();
                if (!clean) return;
                void study.addReaderHighlight(deck.id, {
                  id: `hl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                  text: clean.slice(0, 280),
                  color: hlColor,
                  note: hlNote.trim().slice(0, 220) || undefined,
                  createdAt: Date.now(),
                });
                setHlText("");
                setHlNote("");
                study.setNotice("Saved highlight & note.");
              }}
            >
              <textarea
                rows={2}
                value={hlText}
                onChange={(e) => setHlText(e.target.value)}
                placeholder="Paste or select text from your notes to highlight…"
                className={fieldClass}
              />
              <input
                value={hlNote}
                onChange={(e) => setHlNote(e.target.value)}
                placeholder="Optional margin note / takeaway…"
                className={fieldClass}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(["amber", "sage", "rose"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHlColor(c)}
                      aria-pressed={hlColor === c}
                      className={`size-6 rounded-full border-2 ${
                        c === "amber" ? "bg-amber-300" : c === "sage" ? "bg-emerald-300" : "bg-rose-300"
                      } ${hlColor === c ? "border-ink" : "border-transparent"}`}
                      aria-label={`Highlight color ${c}`}
                    />
                  ))}
                </div>
                <Button type="submit" disabled={!hlText.trim()}>
                  Save highlight
                </Button>
              </div>
            </form>
            {(study.settings.readerHighlights?.[deck.id] ?? []).length > 0 ? (
              <ul className="flex flex-col gap-2 pt-1">
                {(study.settings.readerHighlights?.[deck.id] ?? []).map((item) => (
                  <li
                    key={item.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border-l-4 bg-paper px-3 py-2 text-sm ${
                      item.color === "sage"
                        ? "border-emerald-500"
                        : item.color === "rose"
                          ? "border-rose-500"
                          : "border-amber-500"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-ink">{item.text}</p>
                      {item.note ? <p className="mt-1 text-xs italic text-muted">Note: {item.note}</p> : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => void study.removeReaderHighlight(deck.id, item.id)}
                      aria-label="Remove highlight"
                      className="shrink-0 text-muted hover:text-bad"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-col gap-6">
          {visibleSections.length === 0 && normalizedQuery ? (
            <p className="rounded-2xl border border-dashed border-line bg-sheet px-4 py-5 text-sm text-muted">
              No reviewer sections match <strong>{query.trim()}</strong>.
            </p>
          ) : (
            visibleSections.map((section) => {
              const done = readSet.has(section.id);
              return (
                <section
                  id={`sec-${section.id}`}
                  key={section.id}
                  className="flex scroll-mt-6 flex-col gap-3 border-t border-line pt-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-serif text-3xl text-ink">{section.heading}</h2>
                    <button
                      type="button"
                      onClick={() => study.toggleSectionRead(section.id)}
                      aria-pressed={done}
                      className={`mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                        done
                          ? "border-good bg-good-soft text-good"
                          : "border-line bg-sheet text-muted hover:border-accent hover:text-ink"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Circle className="size-3.5" aria-hidden="true" />
                      )}
                      {done ? "Read" : "Mark done"}
                    </button>
                  </div>
                  {section.summary ? <p className="text-base text-ink">{section.summary}</p> : null}
                  {section.points.length > 0 ? (
                    <ul className="flex flex-col gap-2">
                      {section.points.map((point, index) => (
                        <li key={`${section.id}-${index}`} className="flex gap-3 text-base">
                          <span
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-accent"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {section.remember ? (
                    <p className="border-l-2 border-accent pl-3 font-serif text-lg italic text-ink">
                      {section.remember}
                    </p>
                  ) : null}
                </section>
              );
            })
          )}
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-3xl text-ink">Question bank</h2>
              <p className="text-sm text-muted">
                Stored locally ({deck.questions.length} items). Click any question to peek, edit, or delete.
              </p>
            </div>
            <Button
              variant="ghost"
              disabled={deck.questions.length >= MAX_QUESTIONS}
              onClick={() => {
                setEditorError(null);
                setEditingQuestion(null);
                setAddingQuestion(emptyDraft());
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add question
            </Button>
          </div>

          {addingQuestion ? (
            <QuestionEditorForm
              heading="New question"
              draft={addingQuestion}
              error={editorError}
              onChange={setAddingQuestion}
              onSave={() => void saveNewQuestion()}
              onCancel={() => {
                setAddingQuestion(null);
                setEditorError(null);
              }}
            />
          ) : null}

          {visibleQuestions.length === 0 ? (
            <p className="text-muted">
              {normalizedQuery ? `No questions match “${query.trim()}”.` : "No questions yet."}
            </p>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-sheet">
              {visibleQuestions.map((question, index) => {
                const isEditing = editingQuestion?.id === question.id;
                if (isEditing && editingQuestion) {
                  return (
                    <div key={question.id} className="border-b border-line p-4 last:border-b-0">
                      <QuestionEditorForm
                        heading={`Editing question ${index + 1}`}
                        draft={editingQuestion}
                        error={editorError}
                        onChange={setEditingQuestion}
                        onSave={() => void saveEditedQuestion()}
                        onCancel={() => {
                          setEditingQuestion(null);
                          setEditorError(null);
                        }}
                      />
                    </div>
                  );
                }
                return (
                  <details key={question.id} className="border-b border-line last:border-b-0">
                    <summary className="flex min-h-11 items-start gap-3 px-4 py-3 text-left">
                      <span className="w-6 shrink-0 tabular-nums text-muted">{index + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-accent">{question.topic}</span>
                        <span className="text-base text-ink">{question.prompt}</span>
                      </span>
                    </summary>
                    <div className="flex flex-col gap-2 px-4 pb-4 pl-12">
                      {question.choices.length > 0 ? (
                        <ul className="flex flex-col gap-1 text-sm text-muted">
                          {question.choices.map((choice, choiceIndex) => (
                            <li key={`${question.id}-c-${choiceIndex}`}>{choice}</li>
                          ))}
                        </ul>
                      ) : null}
                      <p className="text-base text-ink">
                        <span className="font-medium">Answer. </span>
                        {question.answer}
                      </p>
                      {question.explanation ? (
                        <p className="text-sm text-muted">{question.explanation}</p>
                      ) : null}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditorError(null);
                            setAddingQuestion(null);
                            setEditingQuestion(draftFromQuestion(question));
                          }}
                          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-paper px-3 text-xs text-ink hover:border-accent"
                        >
                          <Pencil className="size-3" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (noteEditId === question.id) {
                              setNoteEditId(null);
                            } else {
                              setNoteEditId(question.id);
                              setNoteDraft(study.settings.questionNotes?.[question.id] ?? "");
                            }
                          }}
                          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-paper px-3 text-xs text-ink hover:border-accent"
                        >
                          <MessageSquarePlus className="size-3" aria-hidden="true" />
                          {study.settings.questionNotes?.[question.id] ? "Edit hint" : "+ Note"}
                        </button>
                                                <button
                          type="button"
                          onClick={() => void removeQuestion(question.id)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-paper px-3 text-xs text-muted hover:border-bad hover:text-bad"
                        >
                          <Trash2 className="size-3" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                      {noteEditId === question.id ? (
                        <form
                          className="flex flex-wrap items-center gap-2 pt-1"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void study.setQuestionNote(question.id, noteDraft);
                            setNoteEditId(null);
                            study.setNotice("Saved personal note.");
                          }}
                        >
                          <input
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            maxLength={280}
                            placeholder="Short memory hook or hint…"
                            className={`${fieldClass} min-w-[180px] flex-1`}
                          />
                          <Button type="submit">Save</Button>
                        </form>
                      ) : study.settings.questionNotes?.[question.id] ? (
                        <p className="rounded-lg bg-paper px-2.5 py-1.5 text-xs italic text-muted">
                          Personal hint: {study.settings.questionNotes[question.id]}
                        </p>
                      ) : null}
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>
      </article>

      <aside className="hidden lg:block">
        <div className="sticky top-6 flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Contents</p>
            <span className="text-xs tabular-nums text-muted">
              {readCount}/{deck.sections.length} read
            </span>
          </div>
          <nav className="flex flex-col gap-1">
            {deck.sections.map((section) => {
              const active = activeSectionId === section.id;
              const done = readSet.has(section.id);
              return (
                <a
                  key={section.id}
                  href={`#sec-${section.id}`}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition ${
                    active
                      ? "bg-paper font-medium text-ink"
                      : "text-muted hover:bg-paper hover:text-ink"
                  }`}
                >
                  <span className="shrink-0">
                    {done ? (
                      <CheckCircle2 className="size-3.5 text-good" aria-hidden="true" />
                    ) : (
                      <Circle className="size-3.5 opacity-40" aria-hidden="true" />
                    )}
                  </span>
                  <span className="truncate">{section.heading}</span>
                </a>
              );
            })}
          </nav>
          <div className="flex flex-col gap-2">
            <Button onClick={() => study.openDeck(deck.id, "quiz")}>Quiz this deck</Button>
            <Button
              variant="ghost"
              disabled={deck.questions.length === 0}
              onClick={() =>
                study.launchQuiz({ deckId: deck.id, mode: "set", format: "flashcards" })
              }
            >
              Flashcards
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function QuestionEditorForm({
  heading,
  draft,
  error,
  onChange,
  onSave,
  onCancel,
}: {
  heading: string;
  draft: QuestionDraft;
  error: string | null;
  onChange: (next: QuestionDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-accent bg-sheet p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-accent">{heading}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Type
          <select
            value={draft.type}
            onChange={(event) => {
              const type = event.target.value as QuestionType;
              onChange({
                ...draft,
                type,
                answer: type === "tf" ? "True" : draft.answer,
              });
            }}
            className={fieldClass}
          >
            <option value="mcq">Multiple choice</option>
            <option value="tf">True / False</option>
            <option value="short">Identification</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Topic
          <input
            value={draft.topic}
            onChange={(event) => onChange({ ...draft, topic: event.target.value })}
            maxLength={40}
            className={fieldClass}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Prompt
        <textarea
          rows={2}
          value={draft.prompt}
          onChange={(event) => onChange({ ...draft, prompt: event.target.value })}
          className={fieldClass}
        />
      </label>
      {draft.type === "mcq" ? (
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Choices (one per line)
          <textarea
            rows={4}
            value={draft.choicesText}
            onChange={(event) => onChange({ ...draft, choicesText: event.target.value })}
            placeholder={"Option A\nOption B\nOption C\nOption D"}
            className={fieldClass}
          />
        </label>
      ) : null}
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Correct answer
        {draft.type === "tf" ? (
          <select
            value={draft.answer === "False" ? "False" : "True"}
            onChange={(event) => onChange({ ...draft, answer: event.target.value })}
            className={fieldClass}
          >
            <option value="True">True</option>
            <option value="False">False</option>
          </select>
        ) : (
          <input
            value={draft.answer}
            onChange={(event) => onChange({ ...draft, answer: event.target.value })}
            placeholder={draft.type === "mcq" ? "Must match one choice line exactly" : "Expected answer (use | for aliases)"}
            className={fieldClass}
          />
        )}
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Explanation (optional)
        <textarea
          rows={2}
          value={draft.explanation}
          onChange={(event) => onChange({ ...draft, explanation: event.target.value })}
          className={fieldClass}
        />
      </label>
      {error ? <p className="text-xs text-bad">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save question</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
