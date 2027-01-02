import { useEffect, useState } from "react";
import { useStudy } from "@/components/hearth/study-context";

export function Splash({ onDone }: { onDone: () => void }) {
  const study = useStudy();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const leaveTimer = window.setTimeout(() => setLeaving(true), 950);
    const doneTimer = window.setTimeout(() => onDone(), 1320);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      role="presentation"
      onClick={onDone}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-paper text-ink transition-opacity duration-350 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        {study.settings.customLogo ? (
          <img
            src={study.settings.customLogo}
            alt="Hearth logo"
            className="hearth-splash-logo size-20 rounded-2xl border border-line bg-sheet object-cover shadow-md"
          />
        ) : (
          <span className="hearth-splash-logo flex size-20 items-center justify-center rounded-2xl bg-cover font-serif text-4xl font-semibold text-[var(--color-cover-text)] shadow-md">
            H
          </span>
        )}

        <div className="hearth-splash-text flex flex-col items-center gap-1">
          <p className="font-serif text-3xl font-semibold tracking-tight text-ink">Hearth</p>
          <p className="text-xs tracking-wide text-muted">Offline study desk</p>
        </div>

        <div className="mt-1 h-0.5 w-28 overflow-hidden rounded-full bg-line">
          <div className="hearth-splash-bar h-full rounded-full bg-accent" />
        </div>
      </div>
    </div>
  );
}
