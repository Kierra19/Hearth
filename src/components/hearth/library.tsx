import { useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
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

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted">The desk</p>
        <h1 className="font-serif text-4xl text-ink md:text-5xl">
          {empty ? "Notes on the desk." : "What you are keeping."}
        </h1>
        <p className="max-w-xl text-base text-muted">
          Drop notes or a quiz JSON. Hearth builds the reviewer and question bank right on this computer — no Wi-Fi, no server, no account.
        </p>
      </header>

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

      {study.decks.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {study.decks.map((deck) => {
            const last = study.attempts.find(
              (attempt) => attempt.deckId === deck.id && attempt.seat === study.seatName,
            );
            const due = dueQuestionIds(study.attempts, [deck], deck.id, study.seatName).size;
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
                    <p className="text-sm text-muted">{deck.subject}</p>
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
