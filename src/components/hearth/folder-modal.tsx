import { useEffect, useState } from "react";
import { Folder, FolderPlus, X } from "lucide-react";
import type { Deck } from "@/lib/study/types";
import { Button, fieldClass } from "@/components/hearth/ui";

type FolderAssignModalProps = {
  deck: Deck;
  folders: string[];
  onAssign: (folder: string) => void;
  onSkip: () => void;
};

export function FolderAssignModal({
  deck,
  folders,
  onAssign,
  onSkip,
}: FolderAssignModalProps) {
  const [mode, setMode] = useState<"existing" | "new">(folders.length > 0 ? "existing" : "new");
  const [newName, setNewName] = useState("");
  const [selected, setSelected] = useState<string>(folders[0] ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onSkip();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSkip]);

  function handleSubmit() {
    if (mode === "new") {
      const clean = newName.trim().slice(0, 40);
      if (!clean) {
        setError("Enter a folder name to create it.");
        return;
      }
      setError(null);
      onAssign(clean);
      return;
    }
    if (!selected) {
      setError("Pick a folder or create a new one.");
      return;
    }
    setError(null);
    onAssign(selected);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cover/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hearth-folder-modal-title"
    >
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-sheet text-ink shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-line bg-paper px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-accent">Organize new deck</p>
            <h2 id="hearth-folder-modal-title" className="mt-1 truncate font-serif text-2xl text-ink">
              Where should this go?
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">{deck.title}</p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Keep unfiled"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-sheet hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <form
          className="flex flex-col gap-4 px-5 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit();
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={folders.length === 0}
              onClick={() => {
                setMode("existing");
                setError(null);
              }}
              aria-pressed={mode === "existing"}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors ${
                mode === "existing"
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-paper text-ink hover:border-accent disabled:opacity-45"
              }`}
            >
              <Folder className="size-4" aria-hidden="true" />
              Existing folder
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("new");
                setError(null);
              }}
              aria-pressed={mode === "new"}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors ${
                mode === "new"
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-paper text-ink hover:border-accent"
              }`}
            >
              <FolderPlus className="size-4" aria-hidden="true" />
              New folder
            </button>
          </div>

          {mode === "existing" && folders.length > 0 ? (
            <div className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-0.5">
              {folders.map((folder) => {
                const active = selected === folder;
                return (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => {
                      setSelected(folder);
                      setError(null);
                    }}
                    aria-pressed={active}
                    className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3.5 text-left text-sm transition-colors ${
                      active
                        ? "border-accent bg-paper font-medium text-ink"
                        : "border-line bg-sheet text-ink hover:border-accent"
                    }`}
                  >
                    <Folder
                      className={`size-4 shrink-0 ${active ? "text-accent" : "text-muted"}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{folder}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">New folder name</span>
              <input
                value={newName}
                onChange={(event) => {
                  setNewName(event.target.value);
                  if (error) setError(null);
                }}
                maxLength={40}
                autoFocus
                placeholder="e.g. Anatomy, Finals, Week 3"
                className={fieldClass}
              />
            </label>
          )}

          {error ? <p className="text-xs text-bad">{error}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button type="button" variant="quiet" onClick={onSkip}>
              Keep unfiled
            </Button>
            <Button type="submit">
              {mode === "new" ? "Create & save" : "Save to folder"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
