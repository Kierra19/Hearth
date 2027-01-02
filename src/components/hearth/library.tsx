import { useMemo, useState } from "react";
import { Download, FileText, Folder, FolderPlus, Merge, Search, Upload, X } from "lucide-react";
import { deckJson, downloadText, slug } from "@/lib/study/export-html";
import { parseImport } from "@/lib/study/import";
import { dueQuestionIds } from "@/lib/study/due";
import { extractFile, extractString } from "@/lib/study/text";
import { useStudy } from "@/components/hearth/study-context";
import { Button, fieldClass } from "@/components/hearth/ui";

function formatWhen(ts: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(ts);
}

export function Library() {
  const study = useStudy();
  const [paste, setPaste] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<string>("__all__");
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "name" | "due" | "questions">("recent");
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [mergeTitle, setMergeTitle] = useState("");

  const { allFolders, folderCounts, unfiledCount } = useMemo(() => {
    const counts = new Map<string, number>();
    let unfiled = 0;
    const names = new Set<string>(study.settings.folders ?? []);
    for (const deck of study.decks) {
      if (deck.folder) {
        names.add(deck.folder);
        counts.set(deck.folder, (counts.get(deck.folder) ?? 0) + 1);
      } else {
        unfiled += 1;
      }
    }
    return {
      allFolders: [...names].sort((a, b) => a.localeCompare(b)),
      folderCounts: counts,
      unfiledCount: unfiled,
    };
  }, [study.settings.folders, study.decks]);

  const activeFolder =
    selectedFolder === "__all__" || selectedFolder === "__unfiled__" || allFolders.includes(selectedFolder)
      ? selectedFolder
      : "__all__";

  const normalizedQuery = query.trim().toLowerCase();

  async function createFolder() {
    const clean = newFolderName.trim().slice(0, 40);
    if (!clean) return;
    if (allFolders.some((f) => f.toLowerCase() === clean.toLowerCase())) {
      setSelectedFolder(allFolders.find((f) => f.toLowerCase() === clean.toLowerCase()) ?? clean);
      setNewFolderName("");
      setAddingFolder(false);
      return;
    }
    await study.patchSettings({ folders: [...allFolders, clean] });
    setSelectedFolder(clean);
    setNewFolderName("");
    setAddingFolder(false);
    study.setNotice(`Created folder "${clean}".`);
  }

  async function removeFolder(name: string) {
    for (const deck of study.decks) {
      if (deck.folder === name) {
        await study.moveDeckToFolder(deck.id, "");
      }
    }
    await study.patchSettings({ folders: allFolders.filter((f) => f !== name) });
    if (activeFolder === name) setSelectedFolder("__all__");
    study.setNotice(`Removed folder "${name}". Its decks are now unfiled.`);
  }

  async function takeFile(file: File) {
    try {
      const extracted = await extractFile(file);
      if (extracted.json) {
        const parsed = parseImport(extracted.name, extracted.text, false);
        if (parsed.kind !== "skip") {
          await study.importText(extracted.name, extracted.text, "disallow");
          return;
        }
      }
      await study.readNotes({
        filename: extracted.name,
        text: extracted.text,
        truncated: extracted.truncated,
      });
    } catch (error: unknown) {
      study.setNotice(error instanceof Error ? error.message : "Could not open that file.");
    }
  }

  async function takePaste() {
    try {
      const extracted = extractString("pasted-notes.txt", paste);
      if (extracted.json) {
        const parsed = parseImport(extracted.name, extracted.text, false);
        if (parsed.kind !== "skip") {
          await study.importText("pasted-notes.json", extracted.text, "disallow");
          setPaste("");
          return;
        }
      }
      await study.readNotes({
        filename: "pasted notes",
        text: extracted.text,
        truncated: extracted.truncated,
      });
      setPaste("");
    } catch (error: unknown) {
      study.setNotice(error instanceof Error ? error.message : "Could not read that paste.");
    }
  }

  const empty = study.ready && study.decks.length === 0;
  const deckStats = useMemo(() => {
    const dueByDeckId = new Map<string, number>();
    const latestByDeckId = new Map<string, { score: number; total: number }>();
    let totalQuestions = 0;
    let totalDue = 0;
    let latest: { score: number; total: number } | null = null;
    for (const attempt of study.attempts) {
      if (attempt.seat !== study.seatName) continue;
      if (!latest) latest = { score: attempt.score, total: attempt.total };
      if (!latestByDeckId.has(attempt.deckId)) {
        latestByDeckId.set(attempt.deckId, { score: attempt.score, total: attempt.total });
      }
    }
    for (const deck of study.decks) {
      totalQuestions += deck.questions.length;
      const due = dueQuestionIds(study.attempts, [deck], deck.id, study.seatName).size;
      dueByDeckId.set(deck.id, due);
      totalDue += due;
    }
    return {
      dueByDeckId,
      latestByDeckId,
      totalQuestions,
      totalDue,
      latestScore: latest ? `${latest.score}/${latest.total}` : "—",
    };
  }, [study.attempts, study.decks, study.seatName]);

  const visibleDecks = useMemo(() => {
    const filtered = study.decks.filter((deck) => {
      if (activeFolder === "__unfiled__" && deck.folder) return false;
      if (activeFolder !== "__all__" && activeFolder !== "__unfiled__" && deck.folder !== activeFolder) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        deck.title.toLowerCase().includes(normalizedQuery) ||
        deck.subject.toLowerCase().includes(normalizedQuery) ||
        (deck.folder ?? "").toLowerCase().includes(normalizedQuery) ||
        deck.sourceName.toLowerCase().includes(normalizedQuery)
      );
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === "name") return a.title.localeCompare(b.title);
      if (sortBy === "due") {
        const dueDiff = (deckStats.dueByDeckId.get(b.id) ?? 0) - (deckStats.dueByDeckId.get(a.id) ?? 0);
        return dueDiff !== 0 ? dueDiff : b.updatedAt - a.updatedAt;
      }
      if (sortBy === "questions") {
        const qDiff = b.questions.length - a.questions.length;
        return qDiff !== 0 ? qDiff : b.updatedAt - a.updatedAt;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [study.decks, activeFolder, normalizedQuery, sortBy, deckStats.dueByDeckId]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted">The desk</p>
        <h1 className="font-serif text-4xl text-ink md:text-5xl">
          {empty ? "Notes on the desk." : "What you are keeping."}
        </h1>
        <p className="max-w-xl text-base text-muted">
          Drop notes or a quiz JSON. Hearth builds the reviewer and question bank right on this computer — no Wi-Fi, no server, no account.
        </p>
      </header>

      {!empty ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-sheet px-4 py-3">
            <p className="text-xs text-muted">Decks</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-ink">
              {study.decks.length}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-sheet px-4 py-3">
            <p className="text-xs text-muted">Questions</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-ink">
              {deckStats.totalQuestions}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-sheet px-4 py-3">
            <p className="text-xs text-muted">Due for {study.seatName}</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-ink">
              {deckStats.totalDue}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-sheet px-4 py-3">
            <p className="text-xs text-muted">Last score</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-ink">
              {deckStats.latestScore}
            </p>
          </div>
        </div>
      ) : null}

      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const file = event.dataTransfer.files[0];
          if (file) void takeFile(file);
        }}
        className={`flex min-h-36 cursor-pointer flex-col items-start justify-center gap-3 rounded-2xl border border-dashed px-5 py-6 ${
          dragOver ? "border-accent bg-sheet" : "border-line bg-sheet"
        }`}
      >
        <span className="flex size-11 items-center justify-center rounded-xl bg-paper text-accent">
          <Upload className="size-5" aria-hidden="true" />
        </span>
        <span className="text-base font-medium text-ink">
          Drop a .txt, .md, .html, .csv, or quiz .json
        </span>
        <span className="text-sm text-muted">
          Processed 100% locally. Use Markdown headings or “Term: definition” lines for the sharpest quizzes.
        </span>
        <input
          type="file"
          className="sr-only"
          accept=".txt,.md,.markdown,.html,.htm,.csv,.json,text/plain,text/html,text/markdown,application/json"
          disabled={Boolean(study.busy)}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void takeFile(file);
          }}
        />
      </label>

      <div className="flex flex-col gap-3">
        <label className="text-sm font-medium text-ink" htmlFor="paste-notes">
          Or paste notes
        </label>
        <textarea
          id="paste-notes"
          value={paste}
          onChange={(event) => setPaste(event.target.value)}
          rows={5}
          placeholder={"# Topic heading\nTerm: clear definition\nAnother term: another definition…"}
          className={`${fieldClass} min-h-32 resize-y py-3`}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={Boolean(study.busy) || paste.trim().length < 40}
            onClick={() => void takePaste()}
          >
            {study.busy ? "Building…" : "Build deck offline"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => void study.loadSample()}
            disabled={Boolean(study.busy)}
          >
            Open the sample desk
          </Button>
        </div>
      </div>

      {study.decks.length > 0 || allFolders.length > 0 ? (
        <section className="flex flex-col gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedFolder("__all__")}
              aria-pressed={activeFolder === "__all__"}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
                activeFolder === "__all__"
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-sheet text-ink hover:border-accent"
              }`}
            >
              All ({study.decks.length})
            </button>
            {allFolders.map((folder) => {
              const count = folderCounts.get(folder) ?? 0;
              const on = activeFolder === folder;
              return (
                <div key={folder} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(folder)}
                    aria-pressed={on}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
                      on
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-line bg-sheet text-ink hover:border-accent"
                    }`}
                  >
                    <Folder className="size-3.5" aria-hidden="true" />
                    <span>
                      {folder} ({count})
                    </span>
                  </button>
                  {on ? (
                    <button
                      type="button"
                      onClick={() => void removeFolder(folder)}
                      title={`Remove folder "${folder}" (keeps decks)`}
                      aria-label={`Remove folder ${folder}`}
                      className="ml-1 inline-flex size-8 items-center justify-center rounded-full border border-line bg-sheet text-muted hover:text-bad"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })}
            {allFolders.length > 0 && unfiledCount > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedFolder("__unfiled__")}
                aria-pressed={activeFolder === "__unfiled__"}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
                  activeFolder === "__unfiled__"
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-sheet text-ink hover:border-accent"
                }`}
              >
                Unfiled ({unfiledCount})
              </button>
            ) : null}
            {addingFolder ? (
              <form
                className="inline-flex items-center gap-1.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  void createFolder();
                }}
              >
                <input
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                  maxLength={40}
                  autoFocus
                  placeholder="Folder name"
                  aria-label="New folder name"
                  className="h-9 w-40 rounded-full border border-accent bg-sheet px-3 text-sm text-ink outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center rounded-full bg-accent px-3 text-sm font-medium text-accent-ink"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingFolder(false);
                    setNewFolderName("");
                  }}
                  className="inline-flex h-9 items-center rounded-full border border-line bg-sheet px-2.5 text-sm text-muted"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingFolder(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-dashed border-line bg-transparent px-3 text-sm text-muted hover:border-accent hover:text-ink"
              >
                <FolderPlus className="size-3.5" aria-hidden="true" />
                New folder
              </button>
            )}
          </div>
          {study.decks.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="relative min-w-[200px] flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search decks by title, subject, or folder…"
                  aria-label="Search decks"
                  className={`${fieldClass} pl-9`}
                />
              </div>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
                aria-label="Sort decks"
                className={`${fieldClass} w-auto min-w-[165px]`}
              >
                <option value="recent">Sort: Recent</option>
                <option value="name">Sort: Name (A–Z)</option>
                <option value="due">Sort: Most due</option>
                <option value="questions">Sort: Most questions</option>
              </select>
              {study.decks.length >= 2 ? (
                <Button
                  variant={mergeOpen ? "primary" : "ghost"}
                  onClick={() => {
                    setMergeOpen((open) => !open);
                    setMergeIds([]);
                    setMergeTitle("");
                  }}
                >
                  <Merge className="size-4" aria-hidden="true" />
                  Merge decks
                </Button>
              ) : null}
            </div>
          ) : null}
          {mergeOpen ? (
            <form
              className="flex flex-col gap-3 rounded-2xl border border-accent bg-sheet p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void study.mergeDecks(mergeIds, mergeTitle).then(() => {
                  setMergeOpen(false);
                  setMergeIds([]);
                  setMergeTitle("");
                });
              }}
            >
              <div>
                <p className="text-sm font-medium text-ink">Combine decks into a new master deck</p>
                <p className="text-xs text-muted">Originals stay untouched. Duplicate question prompts are skipped automatically.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {study.decks.map((deck) => {
                  const picked = mergeIds.includes(deck.id);
                  return (
                    <button
                      key={deck.id}
                      type="button"
                      aria-pressed={picked}
                      onClick={() =>
                        setMergeIds((current) =>
                          picked ? current.filter((id) => id !== deck.id) : [...current, deck.id],
                        )
                      }
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
                        picked
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-line bg-paper text-ink hover:border-accent"
                      }`}
                    >
                      {deck.title} ({deck.questions.length})
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={mergeTitle}
                  onChange={(event) => setMergeTitle(event.target.value)}
                  maxLength={80}
                  placeholder="New merged deck title (optional)"
                  aria-label="Merged deck title"
                  className={`${fieldClass} min-w-[220px] flex-1`}
                />
                <Button type="submit" disabled={mergeIds.length < 2}>
                  Merge ({mergeIds.length})
                </Button>
                <Button type="button" variant="ghost" onClick={() => setMergeOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}
          {visibleDecks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-sheet px-4 py-6 text-sm text-muted">
              {normalizedQuery ? (
                <>
                  No decks match <strong>{query.trim()}</strong>.
                </>
              ) : (
                <>
                  No decks in this folder yet. Pick a deck under <strong>All</strong> and use its folder selector to move it here.
                </>
              )}
            </p>
          ) : null}
        </section>
      ) : null}

      {visibleDecks.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleDecks.map((deck) => {
            const last = deckStats.latestByDeckId.get(deck.id);
            const due = deckStats.dueByDeckId.get(deck.id) ?? 0;
            return (
              <li
                key={deck.id}
                className="flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-1 text-accent">
                    <FileText className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-muted">{deck.subject}</p>
                      {deck.folder ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-xs text-muted">
                          <Folder className="size-3" aria-hidden="true" />
                          {deck.folder}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="font-serif text-2xl text-ink">{deck.title}</h2>
                    <p className="mt-1 text-sm text-muted">
                      {deck.sections.length} sections · {deck.questions.length} questions ·{" "}
                      {formatWhen(deck.updatedAt)}
                    </p>
                    {last ? (
                      <p className="mt-1 text-sm tabular-nums text-ink">
                        Your last score: {last.score}/{last.total}
                      </p>
                    ) : null}
                    {due > 0 ? <p className="mt-1 text-sm text-accent">{due} due for {study.seatName}</p> : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => study.openDeck(deck.id, "read")}>Read</Button>
                  <Button variant="ghost" onClick={() => study.openDeck(deck.id, "quiz")}>
                    Quiz
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const filename = `${slug(deck.title)}.json`;
                      void downloadText(filename, deckJson(deck), "application/json")
                        .then((outcome) => {
                          if (outcome === "saved") study.setNotice(`Saved ${filename}.`);
                        })
                        .catch(() => study.setNotice("Could not save that deck file."));
                    }}
                    title="Export this deck as JSON to send to your partner"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    Share
                  </Button>
                  {allFolders.length > 0 ? (
                    <select
                      aria-label={`Folder for ${deck.title}`}
                      value={deck.folder ?? ""}
                      onChange={(event) => void study.moveDeckToFolder(deck.id, event.target.value)}
                      className="min-h-11 rounded-xl border border-line bg-paper px-2.5 text-sm text-ink outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <option value="">No folder</option>
                      {allFolders.map((folder) => (
                        <option key={folder} value={folder}>
                          {folder}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  {pendingDelete === deck.id ? (
                    <Button
                      variant="danger"
                      onClick={() =>
                        void study.deleteDeck(deck.id).then(() => setPendingDelete(null))
                      }
                    >
                      Confirm delete
                    </Button>
                  ) : (
                    <Button variant="quiet" onClick={() => setPendingDelete(deck.id)}>
                      Delete
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
