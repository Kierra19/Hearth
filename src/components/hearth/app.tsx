import { lazy, Suspense, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CircleHelp,
  Library,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  PanelLeft,
  Search,
  Pin,
  PinOff,
  Settings,
  Square,
  Sun,
  X,
} from "lucide-react";
import { displayKeybind, matchesKeybind } from "@/lib/study/keys";
import { StudyProvider, useStudy } from "@/components/hearth/study-context";
import { Library as LibraryView } from "@/components/hearth/library";
const Quiz = lazy(() => import("@/components/hearth/quiz").then((m) => ({ default: m.Quiz })));
const Reader = lazy(() => import("@/components/hearth/reader").then((m) => ({ default: m.Reader })));
const Scores = lazy(() => import("@/components/hearth/scores").then((m) => ({ default: m.Scores })));
const SettingsView = lazy(() => import("@/components/hearth/settings-view").then((m) => ({ default: m.SettingsView })));
const CommandPalette = lazy(() => import("@/components/hearth/palette").then((m) => ({ default: m.CommandPalette })));
import { Splash } from "@/components/hearth/splash";
import { Startup } from "@/components/hearth/startup";
import { FolderAssignModal } from "@/components/hearth/folder-modal";
import { OnboardingPrompt, TutorialOverlay } from "@/components/hearth/tutorial";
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
  const [showSplash, setShowSplash] = useState(true);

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
      {/* Reliable draggable region along the top edge (works on Startup and every view) */}
      <div
        data-tauri-drag-region
        onDoubleClick={() => void runWindowAction("maximize")}
        title="Drag to move · Double-click to maximize"
        className="fixed inset-x-0 top-0 z-20 hidden h-8 cursor-grab active:cursor-grabbing md:block"
      />
      {!study.entered ? <Startup /> : <Shell />}
      {showSplash && study.ready && study.settings.startupAnimation ? (
        <Splash onDone={() => setShowSplash(false)} />
      ) : null}
      {study.pendingFolderDeck ? (
        <FolderAssignModal
          deck={study.pendingFolderDeck}
          folders={[...new Set([...(study.settings.folders ?? []), ...study.decks.flatMap((d) => (d.folder ? [d.folder] : []))])].sort((a, b) => a.localeCompare(b))}
          onAssign={(folder) => void study.assignPendingFolder(folder)}
          onSkip={study.dismissPendingFolder}
        />
      ) : null}
      {study.entered && study.ready && !study.settings.hasSeenTutorial && !study.activeTutorial && !startupUpdate ? (
        <OnboardingPrompt
          onStart={study.startFullTour}
          onSkip={study.skipOnboardingTour}
        />
      ) : null}
      {study.activeTutorial ? (
        <TutorialOverlay
          title={study.activeTutorial.title}
          steps={study.activeTutorial.steps}
          onClose={study.closeTutorial}
        />
      ) : null}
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

function isTauriWindow(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function runWindowAction(action: "minimize" | "maximize" | "fullscreen" | "close") {
  if (!isTauriWindow()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    if (action === "minimize") await win.minimize();
    else if (action === "maximize") await win.toggleMaximize();
    else if (action === "fullscreen") {
      const full = await win.isFullscreen();
      await win.setFullscreen(!full);
    } else if (action === "close") await win.close();
  } catch {
    // Ignore outside desktop runtime.
  }
}

function Shell() {
  const study = useStudy();
  const autoHide = study.settings.sidebarAutoHide;
  const [hovered, setHovered] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const panelOpen = !autoHide || hovered;
  const isDark = study.settings.darkMode || study.settings.themePreset === "midnight";
  const isMini = study.settings.miniMode;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (matchesKeybind(event, study.settings.keybinds.fullscreen)) {
        event.preventDefault();
        setFullscreen((prev) => !prev);
        void runWindowAction("fullscreen");
      } else if (matchesKeybind(event, study.settings.keybinds.palette)) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [study.settings.keybinds.fullscreen, study.settings.keybinds.palette]);

  function togglePin() {
    const nextAutoHide = !autoHide;
    void study.patchSettings({ sidebarAutoHide: nextAutoHide });
    if (nextAutoHide) setHovered(false);
  }

  function toggleFullscreen() {
    setFullscreen((prev) => !prev);
    void runWindowAction("fullscreen");
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-paper text-ink md:flex md:h-dvh md:overflow-hidden">

      {/* Slim hover strip along the left edge when auto-hide is enabled */}
      {autoHide ? (
        <>
          <div
            aria-hidden="true"
            onMouseEnter={() => setHovered(true)}
            className="fixed inset-y-0 left-0 z-30 hidden w-4 md:block"
          />
          {!hovered ? (
            <button
              type="button"
              onMouseEnter={() => setHovered(true)}
              onClick={() => setHovered(true)}
              aria-label="Open navigation sidebar"
              title="Hover or click to open menu"
              className="fixed left-3 top-4 z-30 hidden size-9 items-center justify-center rounded-xl border border-line bg-sheet text-ink shadow-sm transition-opacity hover:border-accent md:flex"
            >
              <PanelLeft className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </>
      ) : null}

      {paletteOpen ? (
        <Suspense fallback={null}>
          <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        </Suspense>
      ) : null}
      {/* Desktop Sidebar (pinned or hover-reveal overlay) */}
      <aside
        onMouseEnter={() => autoHide && setHovered(true)}
        onMouseLeave={() => autoHide && setHovered(false)}
        className={`hidden bg-cover text-[var(--color-cover-text)] transition-transform duration-200 ease-out md:flex md:w-64 md:shrink-0 md:flex-col md:px-4 md:py-6 ${
          autoHide
            ? `fixed inset-y-0 left-0 z-40 shadow-2xl ${panelOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"}`
            : "relative translate-x-0"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <Brand />
          <button
            type="button"
            onClick={togglePin}
            title={autoHide ? "Pin sidebar open" : "Auto-hide sidebar"}
            aria-label={autoHide ? "Pin sidebar open" : "Auto-hide sidebar"}
            className="mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
          >
            {autoHide ? (
              <Pin className="size-4" aria-hidden="true" />
            ) : (
              <PinOff className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <Nav vertical onNavigate={() => autoHide && setHovered(false)} />
        <div className="mt-auto flex items-center gap-1.5 pt-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Quick jump (Ctrl+K)"
            className="flex h-9 flex-1 items-center justify-between gap-2 rounded-xl bg-cover-raise px-3 text-xs text-cover-muted hover:text-[var(--color-cover-text)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="size-3.5" aria-hidden="true" />
              Jump
            </span>
            <kbd className="text-[10px] opacity-70">{displayKeybind(study.settings.keybinds.palette)}</kbd>
          </button>
          <button
            type="button"
            onClick={() =>
              void study.patchSettings(
                study.settings.themePreset === "midnight"
                  ? { themePreset: "mono", darkMode: false }
                  : { darkMode: !study.settings.darkMode },
              )
            }
            title={isDark ? "Switch to Light (keeps colorway)" : "Switch to Dark (keeps colorway)"}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-cover-raise text-cover-muted hover:text-[var(--color-cover-text)]"
          >
            {isDark ? (
              <Sun className="size-4" aria-hidden="true" />
            ) : (
              <Moon className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <Seat />
        <div className="mt-4 flex items-center justify-between gap-1 border-t border-cover-raise pt-3">
          <button
            type="button"
            onClick={() => void runWindowAction("minimize")}
            title="Minimize"
            aria-label="Minimize window"
            className="inline-flex h-8 flex-1 items-center justify-center rounded-lg text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void runWindowAction("maximize")}
            title="Maximize / Restore"
            aria-label="Maximize or restore window"
            className="inline-flex h-8 flex-1 items-center justify-center rounded-lg text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
          >
            <Square className="size-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={fullscreen ? "Exit fullscreen (F11)" : "Fullscreen (F11)"}
            aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex h-8 flex-1 items-center justify-center rounded-lg text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
          >
            {fullscreen ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void runWindowAction("close")}
            title="Close Hearth"
            aria-label="Close Hearth"
            className="inline-flex h-8 flex-1 items-center justify-center rounded-lg text-cover-muted hover:bg-bad hover:text-white"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-dvh flex-1 flex-col md:min-h-0 md:overflow-y-auto">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-cover px-4 py-3 text-[var(--color-cover-text)] md:hidden">
          <Brand />
          <Seat compact />
        </header>
        <main
          className={`flex flex-1 flex-col gap-4 px-4 py-6 md:py-8 ${
            autoHide ? "md:px-14 lg:px-20" : "md:px-10"
          } ${study.locked ? "pb-8" : "pb-28 md:pb-10"}`}
        >
          {study.busy ? <Notice>{study.busy}…</Notice> : null}
          {study.notice ? <Notice>{study.notice}</Notice> : null}
          {study.undoDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent bg-sheet px-4 py-2.5 text-sm text-ink">
              <span>
                Removed <strong>{study.undoDelete.deck.title}</strong>.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={study.undoDeckDelete}
                  className="rounded-lg bg-accent px-3 py-1 font-medium text-accent-ink hover:opacity-90"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={study.dismissUndoDelete}
                  className="rounded-lg px-2 py-1 text-muted hover:text-ink"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : null}
          {!study.ready ? <p className="text-muted">Opening the desk…</p> : null}
          <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
            {study.view === "library" ? <LibraryView /> : null}
            {study.view === "read" ? <Reader /> : null}
            {study.view === "quiz" ? <Quiz /> : null}
            {study.view === "scores" ? <Scores /> : null}
            {study.view === "settings" ? <SettingsView /> : null}
          </Suspense>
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
  const study = useStudy();
  return (
    <div data-tauri-drag-region className="flex items-center gap-2.5 px-2">
      {study.settings.customLogo ? (
        <img
          src={study.settings.customLogo}
          alt="Hearth logo"
          className="size-8 shrink-0 rounded-lg border border-cover-raise bg-sheet object-cover"
        />
      ) : null}
      <div className="min-w-0">
        <p className="font-serif text-2xl font-semibold leading-none tracking-tight text-[var(--color-cover-text)]">
          Hearth
        </p>
        <p className="mt-0.5 text-xs text-cover-muted">Offline study desk</p>
      </div>
    </div>
  );
}

function Nav({ vertical, onNavigate }: { vertical?: boolean; onNavigate?: () => void }) {
  return (
    <nav className={vertical ? "mt-8 flex flex-1 flex-col gap-1" : "contents"}>
      {NAV.map((item) => (
        <NavButton key={item.id} item={item} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}

function NavButton({
  item,
  onNavigate,
}: {
  item: (typeof NAV)[number];
  onNavigate?: () => void;
}) {
  const study = useStudy();
  const on = study.view === item.id;
  const Icon = item.icon;
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={() => {
        study.setView(item.id);
        onNavigate?.();
      }}
      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs md:min-h-11 md:flex-row md:justify-start md:gap-2.5 md:px-3 md:text-sm ${
        on
          ? "bg-cover-raise font-medium text-[var(--color-cover-text)]"
          : "text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
      }`}
    >
      <Icon className="size-4.5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </button>
  );
}

function Seat({ compact }: { compact?: boolean }) {
  const study = useStudy();
  const profiles = study.settings.profiles;
  const active = study.activeProfile;
  const activeInitial = (active?.name || "Y").trim().charAt(0).toUpperCase();

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {active ? (
          <button
            type="button"
            onClick={study.switchProfile}
            title={`Active profile: ${active.name} (click to switch)`}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-cover-raise px-2.5 text-sm text-[var(--color-cover-text)]"
          >
            {active.avatar ? (
              <img src={active.avatar} alt={active.name} className="size-6 rounded-full object-cover" />
            ) : (
              <span className="flex size-6 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-ink">
                {activeInitial}
              </span>
            )}
            <span className="max-w-24 truncate">{active.name}</span>
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-2 px-1">
      <p className="px-2 text-xs text-cover-muted">Profiles</p>
      <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
        {profiles.map((profile) => {
          const on = profile.id === active?.id;
          const initial = profile.name.trim().charAt(0).toUpperCase() || "?";
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => void study.patchSettings({ activeProfileId: profile.id })}
              className={`flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-left text-sm ${
                on
                  ? "bg-accent font-medium text-accent-ink"
                  : "bg-cover-raise/60 text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
              }`}
            >
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt={profile.name}
                  className="size-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    on ? "bg-accent-ink/20 text-accent-ink" : "bg-cover text-[var(--color-cover-text)]"
                  }`}
                >
                  {initial}
                </span>
              )}
              <span className="truncate">{profile.name}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={study.switchProfile}
        className="flex min-h-9 items-center gap-2 rounded-xl px-2 text-left text-xs text-cover-muted hover:bg-cover-raise hover:text-[var(--color-cover-text)]"
      >
        <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
        <span>Manage / switch on startup</span>
      </button>
    </div>
  );
}
