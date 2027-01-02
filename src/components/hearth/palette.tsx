import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, CircleHelp, Library, LogOut, Moon, Search, Settings, Sun, BarChart3 } from "lucide-react";
import { useStudy } from "@/components/hearth/study-context";

type PaletteItem = {
  id: string;
  label: string;
  hint: string;
  kind: "view" | "deck" | "action";
  run: () => void;
};

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const study = useStudy();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const isDark = study.settings.darkMode || study.settings.themePreset === "midnight";
    const base: PaletteItem[] = [
      { id: "v-library", label: "Desk", hint: "Browse, search & import decks", kind: "view", run: () => study.setView("library") },
      { id: "v-read", label: "Read", hint: "Open reviewer & question bank", kind: "view", run: () => study.setView("read") },
      { id: "v-quiz", label: "Quiz", hint: "Start a round or flashcards", kind: "view", run: () => study.setView("quiz") },
      { id: "v-scores", label: "Scores", hint: "Trends, streaks & round review", kind: "view", run: () => study.setView("scores") },
      { id: "v-settings", label: "Settings", hint: "Themes, fonts, profiles & backups", kind: "view", run: () => study.setView("settings") },
      {
        id: "a-theme",
        label: isDark ? "Switch to Light (keeps colorway)" : "Switch to Dark (keeps colorway)",
        hint: "Quick dark mode toggle",
        kind: "action",
        run: () =>
          void study.patchSettings(
            study.settings.themePreset === "midnight"
              ? { themePreset: "mono", darkMode: false }
              : { darkMode: !study.settings.darkMode },
          ),
      },
      {
        id: "a-profile",
        label: "Switch profile",
        hint: "Return to startup picker",
        kind: "action",
        run: () => study.switchProfile(),
      },
    ];
    for (const deck of study.decks) {
      base.push({
        id: `d-${deck.id}`,
        label: deck.title,
        hint: `${deck.subject} · ${deck.questions.length} q`,
        kind: "deck",
        run: () => study.openDeck(deck.id, "read"),
      });
    }
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q),
    );
  }, [study, query]);

  if (!open) return null;

  const safeCursor = Math.min(cursor, Math.max(0, items.length - 1));
  const isDark = study.settings.darkMode || study.settings.themePreset === "midnight";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[14vh] backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick jump"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                setCursor((c) => Math.min(c + 1, Math.max(0, items.length - 1)));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setCursor((c) => Math.max(c - 1, 0));
              } else if (event.key === "Enter" && items[safeCursor]) {
                event.preventDefault();
                items[safeCursor]!.run();
                onClose();
              }
            }}
            placeholder="Jump to a deck, view, or action…"
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line bg-sheet px-1.5 py-0.5 text-[10px] text-muted">
            Esc
          </kbd>
        </div>
        <ul className="max-h-72 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted">No matches.</li>
          ) : (
            items.map((item, idx) => {
              const active = idx === safeCursor;
              const Icon =
                item.id === "v-library"
                  ? Library
                  : item.id === "v-read"
                    ? BookOpen
                    : item.id === "v-quiz"
                      ? CircleHelp
                      : item.id === "v-scores"
                        ? BarChart3
                        : item.id === "v-settings"
                          ? Settings
                          : item.id === "a-theme"
                            ? isDark
                              ? Sun
                              : Moon
                            : item.id === "a-profile"
                              ? LogOut
                              : BookOpen;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setCursor(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm ${
                      active ? "bg-sheet text-ink" : "text-muted hover:bg-sheet hover:text-ink"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="truncate font-medium text-ink">{item.label}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{item.hint}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
