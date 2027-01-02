import { Download, Plus, Share2 } from "lucide-react";
import { deckJson, downloadText, reviewerHtml, slug } from "@/lib/study/export-html";
import { MAX_QUESTIONS } from "@/lib/study/types";
import { useStudy } from "@/components/hearth/study-context";
import { Button } from "@/components/hearth/ui";

export function Reader() {
  const study = useStudy();
  const deck = study.active;

  if (!deck) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <h1 className="font-serif text-4xl text-ink">Nothing open.</h1>
        <p className="text-muted">Pick a deck from the desk, or drop new notes first.</p>
        <Button variant="ghost" className="self-start" onClick={() => study.setView("library")}>
          Back to the desk
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_240px]">
      <article className="flex min-w-0 flex-col gap-8">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted">{deck.subject}</p>
        <h1 className="font-serif text-4xl text-ink md:text-5xl">{deck.title}</h1>
        <p className="text-lg text-ink">{deck.overview}</p>
        <p className="text-sm text-muted">From {deck.sourceName}. Saved offline on this device.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => study.openDeck(deck.id, "quiz")}>Quiz this</Button>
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
        </div>
      </header>

      <div className="flex flex-col gap-6">
        {deck.sections.map((section) => (
          <section id={`sec-${section.id}`} key={section.id} className="flex flex-col gap-3 border-t border-line pt-5 scroll-mt-6">
            <h2 className="font-serif text-3xl text-ink">{section.heading}</h2>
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
        ))}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-3xl text-ink">Question bank</h2>
        <p className="text-sm text-muted">
          Stored locally ({deck.questions.length} items). Click any question to peek at the answer.
        </p>
        {deck.questions.length === 0 ? (
          <p className="text-muted">No questions yet.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-sheet">
            {deck.questions.map((question, index) => (
              <details key={question.id} className="border-b border-line last:border-b-0">
                <summary className="flex min-h-11 items-start gap-3 px-4 py-3 text-left">
                  <span className="w-6 shrink-0 tabular-nums text-muted">{index + 1}</span>
                  <span>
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
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
      </article>
      <aside className="hidden lg:block">
        <div className="sticky top-6 flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Contents</p>
          <nav className="flex flex-col gap-1.5">
            {deck.sections.map((section) => (
              <a
                key={section.id}
                href={`#sec-${section.id}`}
                className="truncate rounded-lg px-2 py-1 text-sm text-muted hover:bg-paper hover:text-ink"
              >
                {section.heading}
              </a>
            ))}
          </nav>
          <Button onClick={() => study.openDeck(deck.id, "quiz")}>Quiz this deck</Button>
        </div>
      </aside>
    </div>
  );
}
