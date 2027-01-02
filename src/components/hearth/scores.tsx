import { useMemo } from "react";
import { useStudy } from "@/components/hearth/study-context";

export function Scores() {
  const study = useStudy();
  const attempts = study.attempts;

  const { bySeat, weak } = useMemo(() => {
    const seats = new Map<string, { score: number; total: number; rounds: number }>();
    const topics = new Map<string, { wrong: number; seen: number }>();

    for (const attempt of attempts) {
      const seat = seats.get(attempt.seat) ?? { score: 0, total: 0, rounds: 0 };
      seat.score += attempt.score;
      seat.total += attempt.total;
      seat.rounds += 1;
      seats.set(attempt.seat, seat);
    }

    for (const deck of study.decks) {
      const topicOf = new Map(deck.questions.map((question) => [question.id, question.topic]));
      for (const attempt of attempts) {
        if (attempt.seat !== study.seatName) continue;
        if (attempt.deckId !== deck.id && attempt.deckId !== "all") continue;
        for (const answer of attempt.answers) {
          const topic = topicOf.get(answer.questionId);
          if (!topic) continue;
          const row = topics.get(topic) ?? { wrong: 0, seen: 0 };
          row.seen += 1;
          if (!answer.correct) row.wrong += 1;
          topics.set(topic, row);
        }
      }
    }

    const weakest = [...topics.entries()]
      .filter(([, row]) => row.wrong > 0)
      .sort((a, b) => b[1].wrong / b[1].seen - a[1].wrong / a[1].seen)
      .slice(0, 6);

    return { bySeat: seats, weak: weakest };
  }, [attempts, study.decks, study.seatName]);

  if (attempts.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-3">
        <h1 className="font-serif text-4xl">No scores yet.</h1>
        <p className="text-muted">
          Finish a quiz or merge a score backup from your partner to compare progress.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      <header>
        <p className="text-sm font-medium text-muted">Scores</p>
        <h1 className="font-serif text-4xl">How the rounds went.</h1>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-6">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {[...bySeat.entries()].map(([seat, row]) => (
          <li key={seat} className="rounded-2xl border border-line bg-sheet p-4">
            <p className="text-sm text-muted">{seat}</p>
            <p className="font-serif text-4xl tabular-nums">
              {row.total === 0 ? 0 : Math.round((row.score / row.total) * 100)}%
            </p>
            <p className="text-sm tabular-nums text-muted">
              {row.score}/{row.total} across {row.rounds} round{row.rounds === 1 ? "" : "s"}
            </p>
          </li>
        ))}
      </ul>
      {weak.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-serif text-2xl">Topics slipping for {study.seatName}</h2>
          <ul className="flex flex-col gap-2">
            {weak.map(([topic, row]) => (
              <li
                key={topic}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-sheet px-4"
              >
                <span>{topic}</span>
                <span className="text-sm tabular-nums text-muted">
                  {row.wrong} miss{row.wrong === 1 ? "" : "es"} / {row.seen}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
        </div>
        <section className="flex flex-col gap-3">
          <h2 className="font-serif text-2xl">Recent rounds</h2>
        <ul className="flex flex-col">
          {attempts.slice(0, 20).map((attempt) => (
            <li
              key={attempt.id}
              className="flex min-h-11 items-center justify-between gap-3 border-t border-line py-3"
            >
              <span>
                <span className="block text-ink">{attempt.deckTitle}</span>
                <span className="text-sm text-muted">{attempt.seat}</span>
              </span>
              <span className="tabular-nums text-ink">
                {attempt.score}/{attempt.total}
              </span>
            </li>
          ))}
        </ul>
      </section>
      </div>
    </div>
  );
}
