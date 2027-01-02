import { useMemo, useState } from "react";
import { CheckSquare, Download, FileText, Folder, FolderPlus, Merge, Palette, Pencil, Printer, Search, Sparkles, Square, Trash2, Upload, X } from "lucide-react";
import { cramSheetHtml, deckJson, downloadText, slug } from "@/lib/study/export-html";
import { parseImport } from "@/lib/study/import";
import { extractFile, extractString } from "@/lib/study/text";
import { useStudy } from "@/components/hearth/study-context";
import { TutorialButton } from "@/components/hearth/tutorial";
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
  const [sortBy, setSortBy] = useState<"recent" | "name" | "questions">("recent");
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [mergeTitle, setMergeTitle] = useState("");
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkFolder, setBulkFolder] = useState("");
  const [dragDeckId, setDragDeckId] = useState<string | null>(null);
  const [dropFolder, setDropFolder] = useState<string | null>(null);
  const [editingFolder, setEditingFolder] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [colorDraft, setColorDraft] = useState("#9a4318");
  const [iconDraft, setIconDraft] = useState("📁");
  const [backupDismissed, setBackupDismissed] = useState(false);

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
  const readSet = useMemo(
    () => new Set(study.settings.readSectionIds ?? []),
    [study.settings.readSectionIds],
  );
  const showBackupReminder =
    !backupDismissed &&
    study.decks.length > 0 &&
    (!study.settings.lastBackupAt || Date.now() - study.settings.lastBackupAt > 30 * 86_400_000);

  const deckStats = useMemo(() => {
    const latestByDeckId = new Map<string, { score: number; total: number }>();
    let totalQuestions = 0;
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
    }
    return {
      latestByDeckId,
      totalQuestions,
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
      if (sortBy === "questions") {
        const qDiff = b.questions.length - a.questions.length;
        return qDiff !== 0 ? qDiff : b.updatedAt - a.updatedAt;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [study.decks, activeFolder, normalizedQuery, sortBy]);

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
            <p className="text-xs text-muted">Folders</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums text-ink">
              {allFolders.length}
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

      {showBackupReminder ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-sheet px-4 py-3 text-sm">
          <p className="text-muted">
            {study.settings.lastBackupAt
              ? "It's been over 30 days since your last backup."
              : "Tip: save a quick local backup of your decks & scores."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                const payload = JSON.stringify(
                  { decks: study.decks, attempts: study.attempts, settings: study.settings, exportedAt: Date.now() },
                  null,
                  2,
                );
                const filename = `hearth-backup-${new Date().toISOString().slice(0, 10)}.json`;
                void downloadText(filename, payload, "application/json").then((outcome) => {
                  if (outcome === "saved") {
                    void study.patchSettings({ lastBackupAt: Date.now() });
                    study.setNotice(`Saved backup ${filename}.`);
                  }
                });
              }}
            >
              <Download className="size-4" aria-hidden="true" />
              Export backup
            </Button>
            <Button variant="quiet" onClick={() => setBackupDismissed(true)}>
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {!empty ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={study.launchWeakSpots}>
            <Sparkles className="size-4" aria-hidden="true" />
            Drill Weak Spots
          </Button>
          <TutorialButton onClick={() => study.openFeatureTutorial("weakSpots", "Weak Spots")} />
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
                <div
                  key={folder}
                  onDragOver={(event) => {
                    if (!dragDeckId) return;
                    event.preventDefault();
                    setDropFolder(folder);
                  }}
                  onDragLeave={() => {
                    if (dropFolder === folder) setDropFolder(null);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const dropped = dragDeckId;
                    setDragDeckId(null);
                    setDropFolder(null);
                    if (dropped) void study.moveDeckToFolder(dropped, folder);
                  }}
                  className="inline-flex items-center"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(folder)}
                    aria-pressed={on}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition ${
                      dropFolder === folder
                        ? "scale-105 border-accent bg-accent text-accent-ink ring-2 ring-accent/40"
                        : on
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-line bg-sheet text-ink hover:border-accent"
                    }`}
                  >
                    {study.settings.folderMeta?.[folder]?.icon ? (
                      <span aria-hidden="true">{study.settings.folderMeta[folder]!.icon}</span>
                    ) : study.settings.folderMeta?.[folder]?.color ? (
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: study.settings.folderMeta[folder]!.color }}
                        aria-hidden="true"
                      />
                    ) : (
                      <Folder className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {folder} ({count})
                    </span>
                  </button>
                  {on ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFolder(editingFolder === folder ? null : folder);
                          setRenameDraft(folder);
                          setColorDraft(study.settings.folderMeta?.[folder]?.color ?? "#9a4318");
                          setIconDraft(study.settings.folderMeta?.[folder]?.icon ?? "");
                        }}
                        title={`Customize folder "${folder}"`}
                        aria-label={`Customize folder ${folder}`}
                        className="ml-1 inline-flex size-8 items-center justify-center rounded-full border border-line bg-sheet text-muted hover:text-ink"
                      >
                        <Palette className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const folderDecks = study.decks.filter((d) => d.folder === folder);
                          const filename = `${slug(folder)}-cram-sheet.html`;
                          void downloadText(filename, cramSheetHtml(folder, folderDecks), "text/html").then((o) => {
                            if (o === "saved") study.setNotice(`Saved ${filename}.`);
                          });
                        }}
                        title={`Export printable Cram Sheet for "${folder}"`}
                        aria-label={`Export Cram Sheet for ${folder}`}
                        className="ml-1 inline-flex size-8 items-center justify-center rounded-full border border-line bg-sheet text-muted hover:text-ink"
                      >
                        <Printer className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeFolder(folder)}
                        title={`Remove folder "${folder}" (keeps decks)`}
                        aria-label={`Remove folder ${folder}`}
                        className="ml-1 inline-flex size-8 items-center justify-center rounded-full border border-line bg-sheet text-muted hover:text-bad"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </>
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
                <option value="questions">Sort: Most questions</option>
              </select>
              {study.decks.length >= 2 ? (
                <>
                  <Button
                    variant={selectMode ? "primary" : "ghost"}
                    onClick={() => {
                      setSelectMode((s) => !s);
                      setSelectedIds([]);
                    }}
                  >
                    {selectMode ? <CheckSquare className="size-4" aria-hidden="true" /> : <Square className="size-4" aria-hidden="true" />}
                    {selectMode ? "Done selecting" : "Select"}
                  </Button>
                  <TutorialButton onClick={() => study.openFeatureTutorial("bulkManage", "Bulk Move & Delete")} />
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
                </>
              ) : null}
            </div>
          ) : null}
          {editingFolder ? (
            <form
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-accent bg-sheet p-4"
              onSubmit={(event) => {
                event.preventDefault();
                const target = editingFolder;
                void study.updateFolderMeta(target, { color: colorDraft, icon: iconDraft.trim().slice(0, 4) || undefined });
                if (renameDraft.trim() && renameDraft.trim() !== target) {
                  void study.renameFolder(target, renameDraft.trim());
                  setSelectedFolder(renameDraft.trim());
                }
                setEditingFolder(null);
              }}
            >
              <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-xs font-medium text-muted">
                Rename folder
                <input
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  maxLength={40}
                  className={fieldClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Color
                <input
                  type="color"
                  value={colorDraft}
                  onChange={(e) => setColorDraft(e.target.value)}
                  className="h-11 w-14 cursor-pointer rounded-xl border border-line bg-paper p-1"
                />
              </label>
              <label className="flex w-24 flex-col gap-1 text-xs font-medium text-muted">
                Icon/Emoji
                <input
                  value={iconDraft}
                  onChange={(e) => setIconDraft(e.target.value)}
                  maxLength={4}
                  placeholder="📚"
                  className={fieldClass}
                />
              </label>
              <div className="flex gap-2">
                <Button type="submit">
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Save folder
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditingFolder(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          {selectMode && selectedIds.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent bg-sheet px-4 py-3">
              <p className="text-sm font-medium text-ink">
                {selectedIds.length} deck{selectedIds.length === 1 ? "" : "s"} selected
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkFolder}
                  onChange={(e) => setBulkFolder(e.target.value)}
                  aria-label="Move selected decks to folder"
                  className="min-h-9 rounded-xl border border-line bg-paper px-2.5 text-sm text-ink"
                >
                  <option value="">Unfiled</option>
                  {allFolders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <Button
                  variant="ghost"
                  onClick={() => {
                    void study.bulkMoveDecks(selectedIds, bulkFolder).then(() => {
                      setSelectedIds([]);
                      setSelectMode(false);
                    });
                  }}
                >
                  Move
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    void study.bulkDeleteDecks(selectedIds).then(() => {
                      setSelectedIds([]);
                      setSelectMode(false);
                    });
                  }}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Delete
                </Button>
              </div>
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
            return (
              <li
                key={deck.id}
                draggable={!selectMode}
                onDragStart={() => setDragDeckId(deck.id)}
                onDragEnd={() => {
                  setDragDeckId(null);
                  setDropFolder(null);
                }}
                className={`flex flex-col gap-4 rounded-2xl border bg-sheet p-5 transition ${
                  selectMode && selectedIds.includes(deck.id)
                    ? "border-accent ring-1 ring-accent/40"
                    : "border-line"
                }`}
              >
                <div className="flex items-start gap-3">
                  {selectMode ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds((curr) =>
                          curr.includes(deck.id)
                            ? curr.filter((id) => id !== deck.id)
                            : [...curr, deck.id],
                        )
                      }
                      aria-label={`Select ${deck.title}`}
                      className="mt-1 text-accent"
                    >
                      {selectedIds.includes(deck.id) ? (
                        <CheckSquare className="size-5" aria-hidden="true" />
                      ) : (
                        <Square className="size-5 text-muted" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <span className="mt-1 text-accent">
                      <FileText className="size-5" aria-hidden="true" />
                    </span>
                  )}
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
                    {deck.sections.length > 0 ? (() => {
                      const readCnt = deck.sections.filter((s) => readSet.has(s.id)).length;
                      const pct = Math.round((readCnt / deck.sections.length) * 100);
                      return (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                            <div
                              className="h-full rounded-full bg-accent transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] tabular-nums text-muted">{pct}% read</span>
                        </div>
                      );
                    })() : null}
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
