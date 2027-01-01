import { ArrowRight } from "lucide-react";
import { dueQuestionIds } from "@/lib/study/due";
import { useStudy } from "@/components/hearth/study-context";
import type { Seat } from "@/lib/study/types";

export function Startup() {
  const study = useStudy();

  const profiles: { id: Seat; name: string; initial: string }[] = [
    {
      id: "you",
      name: study.settings.you || "Drei",
      initial: (study.settings.you || "D").trim().charAt(0).toUpperCase(),
    },
    {
      id: "partner",
      name: study.settings.partner || "Nikki",
      initial: (study.settings.partner || "N").trim().charAt(0).toUpperCase(),
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-12 text-ink">
      <div className="flex w-full max-w-2xl flex-col gap-8">
        <header className="flex flex-col items-center gap-3 text-center">
          <p className="font-serif text-5xl text-ink md:text-6xl">Hearth</p>
          <p className="max-w-md text-base text-muted">
            Offline study desk for two. Pick who is studying to load your own due queue and score history.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          {profiles.map((profile) => {
            const rounds = study.attempts.filter((a) => a.seat === profile.name).length;
            const due = dueQuestionIds(study.attempts, study.decks, "all", profile.name).size;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => study.enterAs(profile.id)}
                className="group flex flex-col gap-5 rounded-2xl border border-line bg-sheet p-6 text-left transition-colors duration-150 hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-cover font-serif text-2xl text-[var(--color-cover-text)] transition-colors duration-150 group-hover:bg-accent group-hover:text-accent-ink">
                    {profile.initial}
                  </span>
                  <ArrowRight
                    className="size-5 text-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="font-serif text-3xl text-ink">{profile.name}</p>
                  <p className="mt-1 text-sm tabular-nums text-muted">
                    {study.ready
                      ? rounds === 0
                        ? `${study.decks.length} deck${study.decks.length === 1 ? "" : "s"} ready`
                        : `${rounds} round${rounds === 1 ? "" : "s"}${due > 0 ? ` · ${due} due` : " · caught up"}`
                      : "Opening desk…"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-center text-xs text-muted">
          100% local · no server · change names or colors anytime in Settings
        </p>
      </div>
    </div>
  );
}
