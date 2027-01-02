import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { compileLocalStudyPack } from "@/lib/study/compile-local";
import {
  loadDesk,
  mergeDesk,
  removeDeck,
  replaceDesk,
  saveAttempt as persistAttempt,
  saveDeck,
  saveSettings,
  wipeDesk,
} from "@/lib/study/db";
import { parseImport } from "@/lib/study/import";
import { sampleDeck, SAMPLE_ID } from "@/lib/study/sample";
import { clip } from "@/lib/study/shape";
import { applyAmbient, stopAmbient } from "@/lib/study/ambient";
import { applyTheme } from "@/lib/study/themes";
import { FEATURE_TUTORIALS, FULL_TOUR_STEPS, type TutorialStep } from "@/components/hearth/tutorial";
import type { Attempt, Deck, FolderMeta, Profile, Question, ReaderHighlight, Section, Settings, View } from "@/lib/study/types";
import { defaultSettings, MAX_QUESTIONS, MAX_SECTIONS } from "@/lib/study/types";

export type QuizPreset = {
  deckId?: string;
  topic?: string;
  folders?: string[];
  topics?: string[];
  mode?: "set" | "missed" | "flagged";
  format?: "quiz" | "flashcards";
};

export type ActiveTutorial = {
  title?: string;
  steps: TutorialStep[];
};

type UndoDeleteState = {
  deck: Deck;
  expiresAt: number;
};

type StudyApi = {
  ready: boolean;
  decks: Deck[];
  attempts: Attempt[];
  settings: Settings;
  view: View;
  setView: (view: View) => void;
  activeId: string | null;
  active: Deck | null;
  openDeck: (id: string, view?: View) => void;
  readerShowFolders: boolean;
  showReaderFolders: () => void;
  pendingFolderDeck: Deck | null;
  assignPendingFolder: (folder: string) => Promise<void>;
  dismissPendingFolder: () => void;
  busy: string | null;
  notice: string | null;
  setNotice: (notice: string | null) => void;
  locked: boolean;
  setLocked: (locked: boolean) => void;
  entered: boolean;
  activeProfile: Profile | null;
  enterAs: (profileId: string) => void;
  createProfile: (name: string, avatar?: string) => Promise<Profile | null>;
  updateProfile: (id: string, patch: { name?: string; avatar?: string | null }) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  switchProfile: () => void;
  seatName: string;
  readNotes: (input: { filename: string; text: string; truncated: boolean }) => Promise<void>;
  addQuestions: (deckId: string) => Promise<void>;
  importText: (
    filename: string,
    text: string,
    backupMode: "disallow" | "merge" | "replace",
  ) => Promise<void>;
  deleteDeck: (id: string) => Promise<void>;
  undoDelete: UndoDeleteState | null;
  undoDeckDelete: () => void;
  dismissUndoDelete: () => void;
  toggleFlag: (questionId: string) => void;
  toggleSectionRead: (sectionId: string) => void;
  updateDeck: (deck: Deck) => Promise<void>;
  mergeDecks: (deckIds: string[], title: string) => Promise<void>;
  quizPreset: QuizPreset | null;
  launchQuiz: (preset: QuizPreset) => void;
  clearQuizPreset: () => void;
  moveDeckToFolder: (id: string, folder: string) => Promise<void>;
  renameFolder: (oldName: string, newName: string) => Promise<void>;
  updateFolderMeta: (folderName: string, meta: FolderMeta) => Promise<void>;
  bulkMoveDecks: (ids: string[], folder: string) => Promise<void>;
  bulkDeleteDecks: (ids: string[]) => Promise<void>;
  setQuestionNote: (questionId: string, note: string) => Promise<void>;
  addReaderHighlight: (deckId: string, highlight: ReaderHighlight) => Promise<void>;
  removeReaderHighlight: (deckId: string, highlightId: string) => Promise<void>;
  launchWeakSpots: () => void;
  activeTutorial: ActiveTutorial | null;
  openFeatureTutorial: (key: string, title?: string) => void;
  startFullTour: () => void;
  skipOnboardingTour: () => void;
  closeTutorial: () => void;
  recordAttempt: (attempt: Attempt) => Promise<void>;
  pruneOldAttempts: (days: number) => Promise<number>;
  patchSettings: (patch: Partial<Settings>) => Promise<void>;
  loadSample: () => Promise<void>;
  wipe: () => Promise<void>;
};

const StudyContext = createContext<StudyApi | null>(null);

function outline(deck: Deck): string {
  const sections = deck.sections
    .map(
      (section) =>
        `## ${section.heading}\n${section.summary}\n${section.points.map((point) => `- ${point}`).join("\n")}${
          section.remember ? `\nRemember: ${section.remember}` : ""
        }`,
    )
    .join("\n\n");
  return `${deck.overview}\n\n${sections}`;
}

function freshId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function StudyProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [view, setViewState] = useState<View>("library");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [entered, setEntered] = useState(false);
  const [undoDelete, setUndoDelete] = useState<UndoDeleteState | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const pendingDeleteDeckRef = useRef<Deck | null>(null);
  const [quizPreset, setQuizPreset] = useState<QuizPreset | null>(null);
  const [readerShowFolders, setReaderShowFolders] = useState(true);
  const [pendingFolderDeckId, setPendingFolderDeckId] = useState<string | null>(null);
  const [activeTutorial, setActiveTutorial] = useState<ActiveTutorial | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadDesk()
      .then((snapshot) => {
        if (cancelled) return;
        setDecks(snapshot.decks);
        setAttempts(snapshot.attempts);
        setSettings(snapshot.settings);
        setActiveId(snapshot.decks[0]?.id ?? null);
        setReady(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setNotice(error instanceof Error ? error.message : "The desk could not be opened.");
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setView = useCallback(
    (next: View) => {
      if (locked && next !== view) {
        setNotice("Finish or leave the quiz before switching.");
        return;
      }
      if (next === "read") setReaderShowFolders(true);
      setViewState(next);
    },
    [locked, view],
  );

  const openDeck = useCallback((id: string, next: View = "read") => {
    setActiveId(id);
    if (next === "read") setReaderShowFolders(false);
    setViewState(next);
  }, []);

  const showReaderFolders = useCallback(() => {
    setReaderShowFolders(true);
  }, []);

  const patchSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings((current) => {
      let nextProfiles = current.profiles;
      if ((patch.themePreset || patch.fontPreset) && current.activeProfileId) {
        nextProfiles = current.profiles.map((p) =>
          p.id === current.activeProfileId
            ? {
                ...p,
                themePreset: patch.themePreset ?? p.themePreset,
                fontPreset: patch.fontPreset ?? p.fontPreset,
              }
            : p,
        );
      }
      const next = { ...current, ...patch, profiles: patch.profiles ?? nextProfiles };
      void saveSettings(next).catch(() => setNotice("Could not save that setting."));
      return next;
    });
  }, []);

  useEffect(() => {
    applyTheme(settings.themePreset, settings.customColors, settings.fontPreset, settings.darkMode);
    const px = settings.textSize === "compact" ? "14px" : settings.textSize === "large" ? "17px" : "15px";
    document.documentElement.style.fontSize = px;
    document.documentElement.dataset.corner = settings.cornerStyle;
    document.documentElement.dataset.reduceMotion = settings.reduceMotion ? "true" : "false";
    document.documentElement.dataset.highContrast = settings.highContrast ? "true" : "false";
  }, [
    settings.themePreset,
    settings.customColors,
    settings.fontPreset,
    settings.darkMode,
    settings.textSize,
    settings.cornerStyle,
    settings.reduceMotion,
    settings.highContrast,
  ]);

  useEffect(() => {
    void applyAmbient(settings.ambientKind, settings.ambientVolume, settings.ambientTrackId);
    return () => {
      if (settings.ambientKind === "off") stopAmbient();
    };
  }, [settings.ambientKind, settings.ambientVolume, settings.ambientTrackId]);

  useEffect(() => {
    return () => stopAmbient();
  }, []);

  const enterAs = useCallback(
    (profileId: string) => {
      setSettings((current) => {
        const chosen = current.profiles.find((p) => p.id === profileId);
        const next: Settings = {
          ...current,
          activeProfileId: profileId,
          themePreset: chosen?.themePreset ?? current.themePreset,
          fontPreset: chosen?.fontPreset ?? current.fontPreset,
        };
        void saveSettings(next).catch(() => setNotice("Could not save that profile."));
        return next;
      });
      setEntered(true);
      setViewState("library");
    },
    [],
  );

  const createProfile = useCallback(
    async (rawName: string, avatar?: string): Promise<Profile | null> => {
      const name = clip(rawName, 32);
      if (!name) return null;
      const profile: Profile = { id: freshId(), name, avatar };
      const nextProfiles = [...settings.profiles, profile];
      await patchSettings({
        profiles: nextProfiles,
        activeProfileId: settings.activeProfileId || profile.id,
      });
      return profile;
    },
    [settings.profiles, settings.activeProfileId, patchSettings],
  );

  const updateProfile = useCallback(
    async (id: string, patch: { name?: string; avatar?: string | null }) => {
      const nextProfiles = settings.profiles.map((profile) => {
        if (profile.id !== id) return profile;
        const name = patch.name !== undefined ? clip(patch.name, 32) || profile.name : profile.name;
        const avatar =
          patch.avatar === null ? undefined : patch.avatar !== undefined ? patch.avatar : profile.avatar;
        return { ...profile, name, avatar };
      });
      await patchSettings({ profiles: nextProfiles });
    },
    [settings.profiles, patchSettings],
  );

  const deleteProfile = useCallback(
    async (id: string) => {
      const nextProfiles = settings.profiles.filter((profile) => profile.id !== id);
      const nextActive =
        settings.activeProfileId === id ? (nextProfiles[0]?.id ?? "") : settings.activeProfileId;
      await patchSettings({
        profiles: nextProfiles,
        activeProfileId: nextActive,
      });
      if (nextProfiles.length === 0) setEntered(false);
    },
    [settings.profiles, settings.activeProfileId, patchSettings],
  );

  const switchProfile = useCallback(() => {
    if (locked) {
      setNotice("Finish or leave the quiz before switching profiles.");
      return;
    }
    setEntered(false);
  }, [locked]);

  const readNotes = useCallback(
    async (input: { filename: string; text: string; truncated: boolean }) => {
      if (busy) return;
      setBusy(`Building desk from ${input.filename}`);
      setNotice(input.truncated ? "Very large file: compiled the first 250,000 characters locally." : null);
      try {
        const result = compileLocalStudyPack({
          filename: input.filename,
          text: input.text,
          kind: "create",
        });
        if (!result.ok) {
          setNotice(result.error);
          return;
        }
        const now = Date.now();
        const sections = result.pack.sections.filter((section): section is Section => Boolean(section));
        const questions = result.pack.questions.filter((question): question is Question => Boolean(question));
        if (questions.length === 0 && sections.length === 0) {
          setNotice("Nothing quiz-worthy came out of those notes. Try headings or Term: definition lines.");
          return;
        }
        const deck: Deck = {
          id: freshId(),
          title: result.pack.title || input.filename.replace(/\.[^.]+$/, "") || "Untitled deck",
          subject: result.pack.subject || "Local notes",
          overview: result.pack.overview || sections[0]?.summary || "",
          sourceName: input.filename,
          createdAt: now,
          updatedAt: now,
          sections: sections.slice(0, MAX_SECTIONS),
          questions: questions.slice(0, MAX_QUESTIONS),
        };
        await saveDeck(deck);
        setDecks((current) => [deck, ...current]);
        setActiveId(deck.id);
        setReaderShowFolders(false);
        setPendingFolderDeckId(deck.id);
        setViewState("read");
        setNotice(
          `Built “${deck.title}” offline — ${deck.sections.length} section${deck.sections.length === 1 ? "" : "s"}, ${deck.questions.length} question${deck.questions.length === 1 ? "" : "s"}. Nothing left your device.`,
        );
      } catch (error: unknown) {
        setNotice(error instanceof Error ? error.message : "Could not read those notes.");
      } finally {
        setBusy(null);
      }
    },
    [busy],
  );

  const addQuestions = useCallback(
    async (deckId: string) => {
      const deck = decks.find((item) => item.id === deckId);
      if (!deck || busy) return;
      if (deck.questions.length >= MAX_QUESTIONS) {
        setNotice(`This deck is full at ${MAX_QUESTIONS} questions.`);
        return;
      }
      setBusy("Generating more questions offline");
      try {
        const result = compileLocalStudyPack({
          filename: deck.sourceName,
          text: outline(deck),
          kind: "more",
          existingPrompts: deck.questions.map((question) => question.prompt),
        });
        if (!result.ok) {
          setNotice(result.error);
          return;
        }
        const seen = new Set(deck.questions.map((question) => question.prompt.toLowerCase()));
        const extra = result.pack.questions.filter((question): question is Question => {
          if (!question) return false;
          const key = question.prompt.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        if (extra.length === 0) {
          setNotice("All local facts in this deck already have questions. Import a JSON bank to add more.");
          return;
        }
        const next: Deck = {
          ...deck,
          updatedAt: Date.now(),
          questions: [...deck.questions, ...extra].slice(0, MAX_QUESTIONS),
        };
        await saveDeck(next);
        setDecks((current) => current.map((item) => (item.id === deck.id ? next : item)));
        setNotice(`Added ${extra.length} new question${extra.length === 1 ? "" : "s"} to “${deck.title}”.`);
      } catch (error: unknown) {
        setNotice(error instanceof Error ? error.message : "Could not add questions.");
      } finally {
        setBusy(null);
      }
    },
    [busy, decks],
  );

  const importText = useCallback(
    async (filename: string, text: string, backupMode: "disallow" | "merge" | "replace") => {
      const parsed = parseImport(filename, text, backupMode !== "disallow");
      if (parsed.kind === "skip") {
        setNotice("That text is not a saved reviewer or quiz bank.");
        return;
      }
      if (parsed.kind === "error") {
        setNotice(parsed.error);
        return;
      }
      if (parsed.kind === "backup") {
        if (backupMode === "merge") {
          const merged = await mergeDesk(
            { decks, attempts, settings },
            { decks: parsed.decks, attempts: parsed.attempts },
          );
          setDecks(merged.decks);
          setAttempts(merged.attempts);
          setActiveId((current) => current ?? merged.decks[0]?.id ?? null);
          setViewState("library");
          setNotice(
            `Merged ${parsed.decks.length} deck${parsed.decks.length === 1 ? "" : "s"} and ${parsed.attempts.length} round${parsed.attempts.length === 1 ? "" : "s"} without wiping your local desk.`,
          );
          return;
        }
        await replaceDesk(parsed);
        setDecks(parsed.decks);
        setAttempts(parsed.attempts);
        setSettings(parsed.settings);
        setActiveId(parsed.decks[0]?.id ?? null);
        setViewState("library");
        setNotice(`Replaced local desk with ${parsed.decks.length} decks from backup.`);
        return;
      }
      await saveDeck(parsed.deck);
      setDecks((current) => [parsed.deck, ...current.filter((deck) => deck.id !== parsed.deck.id)]);
      setActiveId(parsed.deck.id);
      setReaderShowFolders(false);
      setPendingFolderDeckId(parsed.deck.id);
      setViewState("read");
      setNotice(`Imported “${parsed.deck.title}” locally — nothing sent anywhere.`);
    },
    [attempts, decks, settings],
  );

  const moveDeckToFolder = useCallback(
    async (id: string, rawFolder: string) => {
      const folder = rawFolder.trim().slice(0, 40);
      const target = decks.find((deck) => deck.id === id);
      if (!target) return;
      const next: Deck = {
        ...target,
        folder: folder || undefined,
        updatedAt: Date.now(),
      };
      await saveDeck(next);
      setDecks((list) => list.map((deck) => (deck.id === id ? next : deck)));
      if (folder && !settings.folders.includes(folder)) {
        await patchSettings({ folders: [...settings.folders, folder] });
      }
      setNotice(folder ? `Moved "${target.title}" to ${folder}.` : `Removed "${target.title}" from folder.`);
    },
    [decks, patchSettings, settings.folders],
  );

  const flushPendingDelete = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const pending = pendingDeleteDeckRef.current;
    pendingDeleteDeckRef.current = null;
    if (pending) {
      void removeDeck(pending.id).catch(() => setNotice("Could not finish removing deck."));
    }
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      const pending = pendingDeleteDeckRef.current;
      if (pending) {
        void removeDeck(pending.id);
      }
    };
  }, []);

  const deleteDeck = useCallback(
    async (id: string) => {
      const target = decks.find((deck) => deck.id === id);
      if (!target) return;
      flushPendingDelete();
      setDecks((current) => current.filter((deck) => deck.id !== id));
      setActiveId((current) => (current === id ? null : current));
      pendingDeleteDeckRef.current = target;
      setUndoDelete({ deck: target, expiresAt: Date.now() + 5500 });
      undoTimerRef.current = window.setTimeout(() => {
        undoTimerRef.current = null;
        const removed = pendingDeleteDeckRef.current;
        pendingDeleteDeckRef.current = null;
        setUndoDelete(null);
        if (removed) {
          void removeDeck(removed.id).catch(() => setNotice("Could not finish removing deck."));
        }
      }, 5500);
    },
    [decks, flushPendingDelete],
  );

  const undoDeckDelete = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const restored = pendingDeleteDeckRef.current;
    pendingDeleteDeckRef.current = null;
    setUndoDelete(null);
    if (!restored) return;
    setDecks((current) =>
      [restored, ...current.filter((deck) => deck.id !== restored.id)].sort(
        (a, b) => b.updatedAt - a.updatedAt,
      ),
    );
    setNotice(`Restored “${restored.title}”.`);
  }, []);

  const dismissUndoDelete = useCallback(() => {
    flushPendingDelete();
    setUndoDelete(null);
  }, [flushPendingDelete]);

  const toggleFlag = useCallback((questionId: string) => {
    setSettings((current) => {
      const exists = current.flaggedIds.includes(questionId);
      const flaggedIds = exists
        ? current.flaggedIds.filter((id) => id !== questionId)
        : [questionId, ...current.flaggedIds].slice(0, 500);
      const next = { ...current, flaggedIds };
      void saveSettings(next).catch(() => setNotice("Could not save that flag."));
      return next;
    });
  }, []);

  const toggleSectionRead = useCallback((sectionId: string) => {
    setSettings((current) => {
      const list = current.readSectionIds ?? [];
      const exists = list.includes(sectionId);
      const readSectionIds = exists
        ? list.filter((id) => id !== sectionId)
        : [sectionId, ...list].slice(0, 500);
      const next = { ...current, readSectionIds };
      void saveSettings(next).catch(() => setNotice("Could not save section progress."));
      return next;
    });
  }, []);

  const updateDeck = useCallback(async (updated: Deck) => {
    const next: Deck = { ...updated, updatedAt: Date.now() };
    await saveDeck(next);
    setDecks((current) =>
      current.map((deck) => (deck.id === next.id ? next : deck)).sort((a, b) => b.updatedAt - a.updatedAt),
    );
  }, []);

  const mergeDecks = useCallback(
    async (deckIds: string[], rawTitle: string) => {
      const chosen = decks.filter((deck) => deckIds.includes(deck.id));
      if (chosen.length < 2) {
        setNotice("Pick at least 2 decks to merge.");
        return;
      }
      const title = clip(rawTitle, 80) || `${chosen[0]!.title} + ${chosen.length - 1} more`;
      const seenPrompts = new Set<string>();
      const questions: Question[] = [];
      for (const deck of chosen) {
        for (const q of deck.questions) {
          const key = q.prompt.trim().toLowerCase();
          if (seenPrompts.has(key)) continue;
          seenPrompts.add(key);
          questions.push({ ...q, id: freshId() });
        }
      }
      const sections: Section[] = chosen.flatMap((deck) =>
        deck.sections.map((section) => ({
          ...section,
          id: freshId(),
          heading: chosen.length > 1 ? `${deck.title}: ${section.heading}`.slice(0, 80) : section.heading,
        })),
      );
      const now = Date.now();
      const merged: Deck = {
        id: freshId(),
        title,
        subject: chosen[0]!.subject || "Merged",
        overview: `Merged from ${chosen.map((d) => d.title).join(", ")}.`.slice(0, 800),
        sourceName: `Merged (${chosen.length} decks)`,
        createdAt: now,
        updatedAt: now,
        sections: sections.slice(0, MAX_SECTIONS),
        questions: questions.slice(0, MAX_QUESTIONS),
      };
      await saveDeck(merged);
      setDecks((current) => [merged, ...current]);
      setActiveId(merged.id);
      setReaderShowFolders(false);
      setPendingFolderDeckId(merged.id);
      setViewState("read");
      setNotice(`Merged ${chosen.length} decks into “${merged.title}” (${merged.questions.length} questions).`);
    },
    [decks],
  );


  const renameFolder = useCallback(
    async (oldName: string, rawNew: string) => {
      const nextName = rawNew.trim().slice(0, 40);
      if (!nextName || nextName === oldName) return;
      const updatedDecks = decks.map((deck) =>
        deck.folder === oldName ? { ...deck, folder: nextName, updatedAt: Date.now() } : deck,
      );
      for (const d of updatedDecks) {
        if (d.folder === nextName && decks.find((x) => x.id === d.id)?.folder === oldName) {
          await saveDeck(d);
        }
      }
      setDecks(updatedDecks);
      const nextFolders = [...new Set(settings.folders.map((f) => (f === oldName ? nextName : f)))];
      if (!nextFolders.includes(nextName)) nextFolders.push(nextName);
      const nextMeta = { ...settings.folderMeta };
      if (nextMeta[oldName]) {
        nextMeta[nextName] = nextMeta[oldName];
        delete nextMeta[oldName];
      }
      await patchSettings({ folders: nextFolders, folderMeta: nextMeta });
      setNotice(`Renamed folder "${oldName}" to "${nextName}".`);
    },
    [decks, settings.folders, settings.folderMeta, patchSettings],
  );

  const updateFolderMeta = useCallback(
    async (folderName: string, meta: FolderMeta) => {
      const nextMeta = {
        ...settings.folderMeta,
        [folderName]: {
          ...settings.folderMeta[folderName],
          ...meta,
        },
      };
      await patchSettings({ folderMeta: nextMeta });
    },
    [settings.folderMeta, patchSettings],
  );

  const bulkMoveDecks = useCallback(
    async (ids: string[], rawFolder: string) => {
      const idSet = new Set(ids);
      const folder = rawFolder.trim().slice(0, 40);
      const nextDecks: Deck[] = [];
      for (const deck of decks) {
        if (idSet.has(deck.id)) {
          const updated: Deck = { ...deck, folder: folder || undefined, updatedAt: Date.now() };
          await saveDeck(updated);
          nextDecks.push(updated);
        } else {
          nextDecks.push(deck);
        }
      }
      setDecks(nextDecks);
      if (folder && !settings.folders.includes(folder)) {
        await patchSettings({ folders: [...settings.folders, folder] });
      }
      setNotice(
        folder
          ? `Moved ${ids.length} deck${ids.length === 1 ? "" : "s"} to "${folder}".`
          : `Unfiled ${ids.length} deck${ids.length === 1 ? "" : "s"}.`,
      );
    },
    [decks, settings.folders, patchSettings],
  );

  const bulkDeleteDecks = useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      for (const id of ids) {
        await removeDeck(id).catch(() => {});
      }
      setDecks((current) => current.filter((deck) => !idSet.has(deck.id)));
      setActiveId((current) => (current && idSet.has(current) ? null : current));
      setNotice(`Deleted ${ids.length} deck${ids.length === 1 ? "" : "s"}.`);
    },
    [],
  );

  const setQuestionNote = useCallback(
    async (questionId: string, rawNote: string) => {
      const note = rawNote.trim().slice(0, 280);
      const nextNotes = { ...settings.questionNotes };
      if (note) nextNotes[questionId] = note;
      else delete nextNotes[questionId];
      await patchSettings({ questionNotes: nextNotes });
    },
    [settings.questionNotes, patchSettings],
  );

  const addReaderHighlight = useCallback(
    async (deckId: string, highlight: ReaderHighlight) => {
      const currentList = settings.readerHighlights[deckId] ?? [];
      const nextMap = {
        ...settings.readerHighlights,
        [deckId]: [highlight, ...currentList].slice(0, 60),
      };
      await patchSettings({ readerHighlights: nextMap });
    },
    [settings.readerHighlights, patchSettings],
  );

  const removeReaderHighlight = useCallback(
    async (deckId: string, highlightId: string) => {
      const currentList = settings.readerHighlights[deckId] ?? [];
      const filtered = currentList.filter((h) => h.id !== highlightId);
      const nextMap = { ...settings.readerHighlights };
      if (filtered.length > 0) nextMap[deckId] = filtered;
      else delete nextMap[deckId];
      await patchSettings({ readerHighlights: nextMap });
    },
    [settings.readerHighlights, patchSettings],
  );

  const openFeatureTutorial = useCallback((key: string, title?: string) => {
    const steps = FEATURE_TUTORIALS[key];
    if (!steps || steps.length === 0) return;
    setActiveTutorial({ title, steps });
  }, []);

  const startFullTour = useCallback(() => {
    setActiveTutorial({ title: "Quick Tour", steps: FULL_TOUR_STEPS });
  }, []);

  const skipOnboardingTour = useCallback(() => {
    setActiveTutorial(null);
    void patchSettings({ hasSeenTutorial: true });
  }, [patchSettings]);

  const closeTutorial = useCallback(() => {
    setActiveTutorial(null);
    if (!settings.hasSeenTutorial) {
      void patchSettings({ hasSeenTutorial: true });
    }
  }, [settings.hasSeenTutorial, patchSettings]);

  const launchQuiz = useCallback((preset: QuizPreset) => {
    if (preset.deckId && preset.deckId !== "all") {
      setActiveId(preset.deckId);
    }
    setQuizPreset(preset);
    setViewState("quiz");
  }, []);


  const activeProfile = useMemo(
    () =>
      settings.profiles.find((profile) => profile.id === settings.activeProfileId) ??
      settings.profiles[0] ??
      null,
    [settings.profiles, settings.activeProfileId],
  );
  const seatName = activeProfile?.name || "You";

  const launchWeakSpots = useCallback(() => {
    const qTopic = new Map<string, string>();
    for (const deck of decks) {
      for (const q of deck.questions) qTopic.set(q.id, q.topic);
    }
    const stats = new Map<string, { right: number; total: number }>();
    for (const attempt of attempts) {
      if (attempt.seat !== seatName) continue;
      for (const ans of attempt.answers) {
        const topic = qTopic.get(ans.questionId);
        if (!topic) continue;
        const curr = stats.get(topic) ?? { right: 0, total: 0 };
        curr.total += 1;
        if (ans.correct) curr.right += 1;
        stats.set(topic, curr);
      }
    }
    const weak = [...stats.entries()]
      .filter(([, s]) => s.total >= 2 && s.right / s.total < 0.8)
      .sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total)
      .slice(0, 5)
      .map(([topic]) => topic);
    if (weak.length === 0) {
      setNotice("No slipping topics found yet — take a round first or try Missed mode.");
      setQuizPreset({ deckId: "all", mode: "missed" });
    } else {
      setNotice(`Targeting ${weak.length} weak topic${weak.length === 1 ? "" : "s"}: ${weak.join(", ")}.`);
      setQuizPreset({ deckId: "all", topics: weak, mode: "set" });
    }
    setViewState("quiz");
  }, [decks, attempts, seatName]);

  const clearQuizPreset = useCallback(() => {
    setQuizPreset(null);
  }, []);

  const recordAttempt = useCallback(async (attempt: Attempt) => {
    await persistAttempt(attempt);
    setAttempts((current) => [attempt, ...current].slice(0, 400));
  }, []);

  const pruneOldAttempts = useCallback(
    async (days: number) => {
      const cutoff = Date.now() - days * 86_400_000;
      const kept = attempts.filter((a) => a.finishedAt >= cutoff);
      const removed = attempts.length - kept.length;
      if (removed === 0) return 0;
      await replaceDesk({ decks, attempts: kept, settings });
      setAttempts(kept);
      return removed;
    },
    [attempts, decks, settings],
  );

  const loadSample = useCallback(async () => {
    const existing = decks.find((deck) => deck.id === SAMPLE_ID);
    if (existing) {
      setActiveId(existing.id);
      setViewState("read");
      return;
    }
    const deck = sampleDeck();
    await saveDeck(deck);
    setDecks((current) => [deck, ...current]);
    setActiveId(deck.id);
    setViewState("read");
    setNotice("Sample desk is open. Delete it whenever you want.");
  }, [decks]);

  const wipe = useCallback(async () => {
    await wipeDesk();
    setDecks([]);
    setAttempts([]);
    setSettings(defaultSettings);
    setActiveId(null);
    setLocked(false);
    setEntered(false);
    setViewState("library");
    setNotice("The desk is clear.");
  }, []);

  const active = useMemo(
    () => decks.find((deck) => deck.id === activeId) ?? null,
    [decks, activeId],
  );
  const pendingFolderDeck = useMemo(
    () => (pendingFolderDeckId ? decks.find((deck) => deck.id === pendingFolderDeckId) ?? null : null),
    [decks, pendingFolderDeckId],
  );
  const assignPendingFolder = useCallback(
    async (folder: string) => {
      const targetId = pendingFolderDeckId;
      setPendingFolderDeckId(null);
      if (!targetId) return;
      await moveDeckToFolder(targetId, folder);
    },
    [pendingFolderDeckId, moveDeckToFolder],
  );
  const dismissPendingFolder = useCallback(() => {
    setPendingFolderDeckId(null);
  }, []);

  const api = useMemo<StudyApi>(
    () => ({
      ready,
      decks,
      attempts,
      settings,
      view,
      setView,
      activeId,
      active,
      openDeck,
      readerShowFolders,
      showReaderFolders,
      pendingFolderDeck,
      assignPendingFolder,
      dismissPendingFolder,
      busy,
      notice,
      setNotice,
      locked,
      setLocked,
      entered,
      activeProfile,
      enterAs,
      createProfile,
      updateProfile,
      deleteProfile,
      switchProfile,
      seatName: clip(seatName, 32) || "You",
      readNotes,
      addQuestions,
      importText,
      deleteDeck,
      undoDelete,
      undoDeckDelete,
      dismissUndoDelete,
      toggleFlag,
      toggleSectionRead,
      updateDeck,
      mergeDecks,
      quizPreset,
      launchQuiz,
      clearQuizPreset,
      moveDeckToFolder,
      renameFolder,
      updateFolderMeta,
      bulkMoveDecks,
      bulkDeleteDecks,
      setQuestionNote,
      addReaderHighlight,
      removeReaderHighlight,
      launchWeakSpots,
      activeTutorial,
      openFeatureTutorial,
      startFullTour,
      skipOnboardingTour,
      closeTutorial,
      recordAttempt,
      pruneOldAttempts,
      patchSettings,
      loadSample,
      wipe,
    }),
    [
      ready,
      decks,
      attempts,
      settings,
      view,
      setView,
      activeId,
      active,
      openDeck,
      readerShowFolders,
      showReaderFolders,
      pendingFolderDeck,
      assignPendingFolder,
      dismissPendingFolder,
      busy,
      notice,
      locked,
      entered,
      activeProfile,
      enterAs,
      createProfile,
      updateProfile,
      deleteProfile,
      switchProfile,
      seatName,
      readNotes,
      addQuestions,
      importText,
      deleteDeck,
      undoDelete,
      undoDeckDelete,
      dismissUndoDelete,
      toggleFlag,
      toggleSectionRead,
      updateDeck,
      mergeDecks,
      quizPreset,
      launchQuiz,
      clearQuizPreset,
      moveDeckToFolder,
      renameFolder,
      updateFolderMeta,
      bulkMoveDecks,
      bulkDeleteDecks,
      setQuestionNote,
      addReaderHighlight,
      removeReaderHighlight,
      launchWeakSpots,
      activeTutorial,
      openFeatureTutorial,
      startFullTour,
      skipOnboardingTour,
      closeTutorial,
      recordAttempt,
      pruneOldAttempts,
      patchSettings,
      loadSample,
      wipe,
    ],
  );

  return <StudyContext.Provider value={api}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyApi {
  const value = useContext(StudyContext);
  if (!value) throw new Error("Study desk is missing.");
  return value;
}
