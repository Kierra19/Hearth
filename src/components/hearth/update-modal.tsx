import { useEffect } from "react";
import { RefreshCw, Sparkles, Wrench, X } from "lucide-react";
import {
  APP_VERSION,
  parseReleaseNotes,
  type ChangelogSections,
  type UpdateInfo,
  type UpdateLogEntry,
} from "@/lib/study/updater";
import { Button } from "@/components/hearth/ui";

type UpdateModalProps = {
  update: UpdateInfo;
  mode: "available" | "whats-new" | "preview";
  history?: UpdateLogEntry[];
  installing?: boolean;
  progress?: string;
  onUpdateNow?: () => void;
  onSkipVersion?: () => void;
  onDismiss: () => void;
};

type SectionMeta = {
  key: keyof ChangelogSections;
  label: string;
  badgeClass: string;
  dotClass: string;
  icon: typeof Sparkles;
};

const SECTION_META: SectionMeta[] = [
  {
    key: "added",
    label: "Added",
    badgeClass: "bg-good-soft text-good",
    dotClass: "bg-good",
    icon: Sparkles,
  },
  {
    key: "changed",
    label: "Changed",
    badgeClass: "bg-paper text-accent",
    dotClass: "bg-accent",
    icon: RefreshCw,
  },
  {
    key: "fixed",
    label: "Fixed",
    badgeClass: "bg-bad-soft text-bad",
    dotClass: "bg-bad",
    icon: Wrench,
  },
];

function ChangelogBody({ sections }: { sections: ChangelogSections }) {
  const hasStructured =
    sections.added.length > 0 ||
    sections.changed.length > 0 ||
    sections.fixed.length > 0;
  const hasOther = sections.other.length > 0;

  if (!hasStructured && !hasOther) {
    return (
      <p className="text-sm text-muted">
        A newer version of Hearth is ready to download from GitHub Releases. Your decks, scores, and profiles stay right where they are.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {SECTION_META.map((meta) => {
        const items = sections[meta.key];
        if (items.length === 0) return null;
        const Icon = meta.icon;
        return (
          <section key={meta.key} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {meta.label}
              </span>
            </div>
            <ul className="flex flex-col gap-1.5 pl-1">
              {items.map((item, idx) => (
                <li key={`${meta.key}-${idx}`} className="flex items-start gap-2.5 text-sm text-ink">
                  <span
                    className={`mt-2 size-1.5 shrink-0 rounded-full ${meta.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {hasOther ? (
        <section className="flex flex-col gap-1.5">
          {hasStructured ? (
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Notes</p>
          ) : null}
          <ul className="flex flex-col gap-1.5 pl-1">
            {sections.other.map((item, idx) => (
              <li key={`other-${idx}`} className="flex items-start gap-2.5 text-sm text-muted">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-line" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function UpdateModal({
  update,
  mode,
  history,
  installing = false,
  progress,
  onUpdateNow,
  onSkipVersion,
  onDismiss,
}: UpdateModalProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !installing) {
        onDismiss();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [installing, onDismiss]);

  const isWhatsNew = mode === "whats-new";
  const isPreview = mode === "preview";
  const logEntries =
    isWhatsNew && history && history.length > 0 ? history : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cover/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hearth-update-title"
    >
      <div className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-sheet text-ink shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b border-line bg-paper px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-accent">
              {isWhatsNew
                ? `Update log · ${update.date} · v${update.version}`
                : isPreview
                  ? `Preview · ${update.date} · v${APP_VERSION} → v${update.version}`
                  : `Update available · ${update.date} · v${APP_VERSION} → v${update.version}`}
            </p>
            <h2 id="hearth-update-title" className="mt-1 font-serif text-2xl text-ink">
              {isWhatsNew
                ? "What changed in Hearth"
                : `Hearth v${update.version} is ready`}
            </h2>
          </div>
          {!installing ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close update dialog"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-sheet hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </header>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
          {logEntries ? (
            logEntries.map((entry, idx) => (
              <div
                key={`${entry.date}-${entry.version}`}
                className={idx > 0 ? "flex flex-col gap-3 border-t border-line pt-5" : "flex flex-col gap-3"}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-serif text-xl text-ink">
                    {entry.date} · <span className="text-accent">v{entry.version}</span>
                  </h3>
                  {entry.version === APP_VERSION ? (
                    <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-medium text-muted">
                      Installed
                    </span>
                  ) : null}
                </div>
                <ChangelogBody sections={parseReleaseNotes(entry.notes)} />
              </div>
            ))
          ) : (
            <ChangelogBody sections={update.sections} />
          )}

          {installing ? (
            <p className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm font-medium text-accent">
              {progress || "Downloading update…"}
            </p>
          ) : null}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper px-5 py-3.5">
          {isWhatsNew ? (
            <>
              <p className="text-xs text-muted">Oldest logs auto-clear if storage fills up.</p>
              <Button onClick={onDismiss}>Got it</Button>
            </>
          ) : (
            <>
              <Button
                variant="quiet"
                disabled={installing}
                onClick={onSkipVersion}
              >
                Skip this version
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" disabled={installing} onClick={onDismiss}>
                  Later
                </Button>
                <Button disabled={installing} onClick={onUpdateNow}>
                  {installing ? "Updating…" : isPreview ? "Close preview" : "Update now"}
                </Button>
              </div>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
