import { useEffect, useState } from "react";
import { BarChart3, BookOpen, CircleHelp, Library, LogOut, Settings } from "lucide-react";
import { StudyProvider, useStudy } from "@/components/hearth/study-context";
import { Library as LibraryView } from "@/components/hearth/library";
import { Quiz } from "@/components/hearth/quiz";
import { Reader } from "@/components/hearth/reader";
import { Scores } from "@/components/hearth/scores";
import { SettingsView } from "@/components/hearth/settings-view";
import { Startup } from "@/components/hearth/startup";
import { UpdateModal } from "@/components/hearth/update-modal";
import { Notice } from "@/components/hearth/ui";
import {
  checkForAppUpdate,
  installPendingUpdate,
  skipVersion,
  type UpdateInfo,
} from "@/lib/study/updater";
import type { View } from "@/lib/study/types";

const NAV: { id: View; label: string; icon: typeof Library }[] = [
  { id: "library", label: "Desk", icon: Library },
  { id: "read", label: "Read", icon: BookOpen },
  { id: "quiz", label: "Quiz", icon: CircleHelp },
  { id: "scores", label: "Scores", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

export function App() {
  return (
    <StudyProvider>
      <Root />
    </StudyProvider>
  );
}

function Root() {
  const study = useStudy();
  const [startupUpdate, setStartupUpdate] = useState<UpdateInfo | null>(null);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState("");

  useEffect(() => {
    let active = true;
    void checkForAppUpdate({ respectSkipped: true }).then((status) => {
      if (active && status.state === "available") {
        setStartupUpdate(status.update);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleStartupInstall() {
    if (!startupUpdate) return;
    setInstalling(true);
    setProgress("Starting download…");
    const result = await installPendingUpdate((label) => setProgress(label), startupUpdate);
    setInstalling(false);
    setProgress("");
    setStartupUpdate(null);
    study.setNotice(result.message);
  }

  return (
    <>
      {!study.entered ? <Startup /> : <Shell />}
      {startupUpdate ? (
        <UpdateModal
          update={startupUpdate}
          mode="available"
          installing={installing}
          progress={progress}
          onUpdateNow={() => void handleStartupInstall()}
          onSkipVersion={() => {
            skipVersion(startupUpdate.version);
            setStartupUpdate(null);
            study.setNotice(`Skipped v${startupUpdate.version}. You can still install it anytime in Settings → Updates.`);
          }}
          onDismiss={() => setStartupUpdate(null)}
        />
      ) : null}
    </>
  );
}

function Shell() {
  const study = useStudy();
  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper text-ink md:grid md:h-dvh md:grid-cols-5 md:overflow-hidden">
      <aside className="hidden bg-cover text-[var(--color-cover-text)] md:col-span-1 md:flex md:flex-col md:px-4 md:py-6">
        <Brand />
        <Nav vertical />
        <Seat />
      </aside>
      <div className="flex min-h-dvh flex-col md:col-span-4 md:min-h-0 md:overflow-y-auto">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-cover px-4 py-3 text-[var(--color-cover-text)] md:hidden">
          <Brand />
          <Seat compact />
        </header>
        <main
          className={`flex flex-1 flex-col gap-4 px-4 py-6 md:px-10 md:py-8 ${study.locked ? "pb-8" : "pb-28 md:pb-10"}`}
        >
          {study.busy ? <Notice>{study.busy}…</Notice> : null}
          {study.notice ? <Notice>{study.notice}</Notice> : null}
          {!study.ready ? <p className="text-muted">Opening the desk…</p> : null}
          {study.view === "library" ? <LibraryView /> : null}
          {study.view === "read" ? <Reader /> : null}
          {study.view === "quiz" ? <Quiz /> : null}
          {study.view === "scores" ? <Scores /> : null}
          {study.view === "settings" ? <SettingsView /> : null}
        </main>
        {study.locked ? null : (
          <nav className="dock fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-cover-raise bg-cover text-cover-muted md:hidden">
            {NAV.map((item) => (
              <NavButton key={item.id} item={item} />
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="px-2">
      <p className="font-serif text-2xl text-[var(--color-cover-text)]">Hearth</p>
      <p className="text-sm text-cover-muted">Offline study desk</p>
    </div>
  );
}

function Nav({ vertical }: { vertical?: boolean }) {
  return (
    <nav className={vertical ? "mt-8 flex flex-1 flex-col gap-1" : "contents"}>
      {NAV.map((item) => (
        <NavButton key={item.id} item={item} />
      ))}
    </nav>
  );
}

function NavButton({ item }: { item: (typeof NAV)[number] }) {
  const study = useStudy();
  const on = study.view === item.id;
  const Icon = item.icon;
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={() => study.setView(item.id)}
      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs md:min-h-11 md:flex-row md:justify-start md:gap-2 md:px-3 md:text-sm ${
        on
          ? "bg-cover-raise text-[var(--color-cover-text)]"
          : "text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
      }`}
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </button>
  );
}

function Seat({ compact }: { compact?: boolean }) {
  const study = useStudy();
  return (
    <div className={compact ? "flex items-center gap-1" : "mt-4 flex flex-col gap-2 px-1"}>
      {compact ? null : <p className="px-2 text-sm text-cover-muted">Active profile</p>}
      <div className="flex gap-1">
        <SeatButton id="you" label={study.settings.you} />
        <SeatButton id="partner" label={study.settings.partner} />
      </div>
      {compact ? (
        <button
          type="button"
          onClick={study.switchProfile}
          title="Back to profile picker"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-cover-raise px-2.5 text-cover-muted hover:text-[var(--color-cover-text)]"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={study.switchProfile}
          className="flex min-h-9 items-center gap-2 rounded-xl px-2 text-left text-xs text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
        >
          <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Switch on startup page</span>
        </button>
      )}
    </div>
  );
}

function SeatButton({ id, label }: { id: "you" | "partner"; label: string }) {
  const study = useStudy();
  const on = study.settings.seat === id;
  return (
    <button
      type="button"
      onClick={() => void study.patchSettings({ seat: id })}
      className={`min-h-11 max-w-28 truncate rounded-xl px-3 text-sm ${
        on ? "bg-accent text-accent-ink" : "bg-cover-raise text-cover-muted"
      }`}
    >
      {label || (id === "you" ? "Drei" : "Nikki")}
    </button>
  );
}
