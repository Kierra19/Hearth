import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Flame, Play } from "lucide-react";
import type { Question } from "@/lib/study/types";
import { useStudy } from "@/components/hearth/study-context";

function formatAttemptDate(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(ts);
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function Scores() {
  const study = useStudy();
  const attempts = study.attempts;
  const [openAttemptId, setOpenAttemptId] = useState<string | null>(null);
  const dailyGoal = study.settings.dailyGoal || 20;

  const { bySeat, weak, questionMap, trendPoints, streakDays, todayCount } = useMemo(() => {
    const seats = new Map<string, { score: number; total: number; rounds: number }>();
    const topics = new Map<string, { wrong: number; seen: number; deckIds: Set<string> }>();
    const qMap = new Map<string, { question: Question; deckTitle: string }>();
    const activeDays = new Set<string>();
    const today = dayKey(Date.now());
    let todayTotal = 0;

    for (const attempt of attempts) {
      const seat = seats.get(attempt.seat) ?? { score: 0, total: 0, rounds: 0 };
      seat.score += attempt.score;
      seat.total += attempt.total;
      seat.rounds += 1;
      seats.set(attempt.seat, seat);

      if (attempt.seat === study.seatName) {
        const dk = dayKey(attempt.finishedAt);
        activeDays.add(dk);
        if (dk === today) todayTotal += attempt.total;
      }
    }

    // Consecutive-day streak ending today or yesterday
    let streak = 0;
    const cursor = new Date();
    if (!activeDays.has(dayKey(cursor.getTime()))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDays.has(dayKey(cursor.getTime()))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const myRecent = attempts
      .filter((a) => a.seat === study.seatName && a.total > 0)
      .slice(0, 12)
      .reverse()
      .map((a) => ({
        id: a.id,
        pct: Math.round((a.score / a.total) * 100),
        title: a.deckTitle,
      }));

    for (const deck of study.decks) {
      const topicOf = new Map<string, string>();
      for (const question of deck.questions) {
        topicOf.set(question.id, question.topic);
        qMap.set(question.id, { question, deckTitle: deck.title });
      }
      for (const attempt of attempts) {
        if (attempt.seat !== study.seatName) continue;
        if (attempt.deckId !== deck.id && attempt.deckId !== "all") continue;
        for (const answer of attempt.answers) {
          const topic = topicOf.get(answer.questionId);
          if (!topic) continue;
          const row = topics.get(topic) ?? { wrong: 0, seen: 0, deckIds: new Set<string>() };
          row.seen += 1;
          row.deckIds.add(deck.id);
          if (!answer.correct) row.wrong += 1;
          topics.set(topic, row);
        }
      }
    }

    const weakest = [...topics.entries()]
      .filter(([, row]) => row.wrong > 0)
      .sort((a, b) => b[1].wrong / b[1].seen - a[1].wrong / a[1].seen)
      .slice(0, 6);

    return {
      bySeat: seats,
      weak: weakest,
      questionMap: qMap,
      trendPoints: myRecent,
      streakDays: streak,
      todayCount: todayTotal,
    };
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

  const goalPct = Math.min(100, Math.round((todayCount / dailyGoal) * 100));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">Scores</p>
          <h1 className="font-serif text-4xl">How the rounds went.</h1>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-line bg-sheet px-4 py-3">
          <div className="flex items-center gap-1.5">
            <Flame className="size-4 text-accent" aria-hidden="true" />
            <span className="text-sm font-semibold tabular-nums text-ink">
              {streakDays} day{streakDays === 1 ? "" : "s"}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs tabular-nums text-muted">
              Today: {todayCount} / {dailyGoal}
            </span>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-all" style={{ width: `${goalPct}%` }} />
            </div>
          </div>
        </div>
      </header>

      {trendPoints.length >= 2 ? (
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Recent trend ({study.seatName})
            </p>
            <p className="text-xs tabular-nums text-muted">
              Last {trendPoints.length} rounds · latest {trendPoints[trendPoints.length - 1]?.pct}%
            </p>
          </div>
          <svg
            viewBox="0 0 360 88"
            className="h-24 w-full overflow-visible"
            role="img"
            aria-label="Recent quiz score trend"
          >
            <line x1="0" y1="12" x2="360" y2="12" stroke="var(--color-line)" strokeDasharray="3 3" />
            <line x1="0" y1="44" x2="360" y2="44" stroke="var(--color-line)" strokeDasharray="3 3" />
            <line x1="0" y1="76" x2="360" y2="76" stroke="var(--color-line)" />
            <polyline
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={trendPoints
                .map((pt, idx) => {
                  const x =
                    trendPoints.length === 1
                      ? 180
                      : (idx / (trendPoints.length - 1)) * 344 + 8;
                  const y = 76 - (pt.pct / 100) * 64;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(" ")}
            />
            {trendPoints.map((pt, idx) => {
              const x =
                trendPoints.length === 1
                  ? 180
                  : (idx / (trendPoints.length - 1)) * 344 + 8;
              const y = 76 - (pt.pct / 100) * 64;
              return (
                <circle key={pt.id} cx={x} cy={y} r="3.5" fill="var(--color-accent)">
                  <title>{`${pt.title}: ${pt.pct}%`}</title>
                </circle>
              );
            })}
          </svg>
        </section>
      ) : null}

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
              <div>
                <h2 className="font-serif text-2xl">Topics slipping for {study.seatName}</h2>
                <p className="text-xs text-muted">Click any topic to drill it in a quiz.</p>
              </div>
              <ul className="flex flex-col gap-2">
                {weak.map(([topic, row]) => {
                  const targetDeckId = row.deckIds.size === 1 ? [...row.deckIds][0] : "all";
                  return (
                    <li key={topic}>
                      <button
                        type="button"
                        onClick={() =>
                          study.launchQuiz({ deckId: targetDeckId, topic, mode: "set" })
                        }
                        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-line bg-sheet px-4 py-2 text-left transition hover:border-accent"
                      >
                        <span className="truncate font-medium text-ink">{topic}</span>
                        <span className="flex shrink-0 items-center gap-2 text-sm tabular-nums text-muted">
                          <span>
                            {row.wrong} miss{row.wrong === 1 ? "" : "es"} / {row.seen}
                          </span>
                          <Play className="size-3.5 text-accent" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="font-serif text-2xl">Recent rounds</h2>
            <p className="text-xs text-muted">Click a round to review your answers.</p>
          </div>
          <ul className="flex flex-col">
            {attempts.slice(0, 20).map((attempt) => {
              const isOpen = openAttemptId === attempt.id;
              return (
                <li key={attempt.id} className="border-t border-line">
                  <button
                    type="button"
                    onClick={() => setOpenAttemptId(isOpen ? null : attempt.id)}
                    aria-expanded={isOpen}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left transition hover:text-accent"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{attempt.deckTitle}</span>
                      <span className="text-xs text-muted">
                        {attempt.seat} · {formatAttemptDate(attempt.finishedAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums text-ink">
                      <span>
                        {attempt.score}/{attempt.total}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="size-4 text-muted" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="size-4 text-muted" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="mb-3 flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-3">
                      {attempt.answers.length === 0 ? (
                        <p className="text-xs text-muted">No individual answers saved for this round.</p>
                      ) : (
                        attempt.answers.map((answer, idx) => {
                          const found = questionMap.get(answer.questionId);
                          return (
                            <div
                              key={`${attempt.id}-${answer.questionId}-${idx}`}
                              className="flex flex-col gap-1 border-b border-line pb-2.5 last:border-b-0 last:pb-0"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm text-ink">
                                  <span className="mr-1.5 tabular-nums text-muted">{idx + 1}.</span>
                                  {found ? found.question.prompt : "Question no longer in your decks"}
                                </p>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                    answer.correct
                                      ? "bg-good-soft text-good"
                                      : "bg-bad-soft text-bad"
                                  }`}
                                >
                                  {answer.correct ? "Right" : "Missed"}
                                </span>
                              </div>
                              <p className="text-xs text-muted">
                                You answered:{" "}
                                <span className={answer.correct ? "text-good" : "text-bad"}>
                                  {answer.given || "—"}
                                </span>
                              </p>
                              {found && !answer.correct ? (
                                <p className="text-xs text-good">Correct: {found.question.answer}</p>
                              ) : null}
                              {found?.question.explanation ? (
                                <p className="text-xs text-muted">{found.question.explanation}</p>
                              ) : null}
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
