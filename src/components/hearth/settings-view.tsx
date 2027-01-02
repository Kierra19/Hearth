import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  Eye,
  HardDrive,
  Keyboard,
  Volume2,
  Plus,
  CircleHelp,
  Database,
  Download,
  FileCode2,
  LayoutPanelLeft,
  Palette,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { downloadText } from "@/lib/study/export-html";
import {
  buildTemplateInstructions,
  buildTemplateJson,
  getPresetsForPrimary,
  getTemplatePreset,
  TEMPLATE_PRIMARIES,
  type TemplatePrimary,
} from "@/lib/study/template";
import { readImageAsDataUrl } from "@/lib/study/images";
import { extractString } from "@/lib/study/text";
import { FONT_PRESETS, resolveFontPreset, resolveThemeColors, THEME_PRESETS } from "@/lib/study/themes";
import { UpdateModal } from "@/components/hearth/update-modal";
import {
  APP_RELEASE_DATE,
  APP_VERSION,
  checkForAppUpdate,
  clearSkippedVersion,
  CURRENT_RELEASE_NOTES,
  getSkippedVersion,
  getUpdateLog,
  installPendingUpdate,
  parseReleaseNotes,
  PREVIEW_UPDATE_NOTES,
  skipVersion,
  type UpdateInfo,
  type UpdateStatus,
} from "@/lib/study/updater";
import {
  defaultSettings,
  defaultThemeColors,
  QUESTION_MODES,
  QUIZ_LENGTHS,
  type QuestionMode,
  type ThemeColors,
} from "@/lib/study/types";
import { DEFAULT_KEYBINDS, displayKeybind, formatKeyEvent, KEYBIND_LABELS, type KeybindAction } from "@/lib/study/keys";
import { MAX_SOUND_BYTES, playSound, SOUND_PACKS, type SoundPackId } from "@/lib/study/sound";
import { useStudy } from "@/components/hearth/study-context";
import { AMBIENT_OPTIONS, type AmbientKind } from "@/lib/study/ambient";
import {
  AUDIO_POOL_LIMIT_BYTES,
  deleteAudioClip,
  formatBytesCompact,
  listAudioClips,
  saveAudioClip,
  type StoredAudioMeta,
} from "@/lib/study/audio-store";
import { TutorialButton } from "@/components/hearth/tutorial";
import { Button, Field, fieldClass } from "@/components/hearth/ui";

type CategoryId =
  | "appearance"
  | "layout"
  | "profiles"
  | "quiz"
  | "shortcuts"
  | "sound"
  | "accessibility"
  | "storage"
  | "backup"
  | "template"
  | "updates"
  | "reset";

const COLOR_FIELDS: { key: keyof ThemeColors; label: string; hint: string }[] = [
  { key: "accent", label: "Accent", hint: "Buttons, highlights & active profile" },
  { key: "cover", label: "Sidebar", hint: "Navigation panel & mobile bar" },
  { key: "paper", label: "Background", hint: "Main page canvas" },
  { key: "sheet", label: "Cards", hint: "Decks, inputs & quiz boxes" },
  { key: "ink", label: "Text", hint: "Headings & body copy" },
];

export function SettingsView() {
  const study = useStudy();
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [search, setSearch] = useState("");
  const [newProfileName, setNewProfileName] = useState("");
  const [phrase, setPhrase] = useState("");
  const [armed, setArmed] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ state: "idle" });
  const [modalState, setModalState] = useState<{
    mode: "available" | "whats-new" | "preview";
    update: UpdateInfo;
  } | null>(null);
  const [skippedVer, setSkippedVer] = useState<string | null>(() => getSkippedVersion());

  const activeColors = resolveThemeColors(study.settings.themePreset, study.settings.customColors);
  const activePresetName =
    study.settings.themePreset === "custom"
      ? "Custom colors"
      : (THEME_PRESETS.find((p) => p.id === study.settings.themePreset)?.name ?? "Black & White");
  const activeFont = resolveFontPreset(study.settings.fontPreset);
  const activeModeLabel =
    QUESTION_MODES.find((m) => m.id === study.settings.questionMode)?.label ??
    "Mixed (MCQ + True/False)";

  const categories: {
    id: CategoryId;
    title: string;
    subtitle: string;
    keywords: string;
    icon: typeof Palette;
    danger?: boolean;
  }[] = useMemo(
    () => [
      {
        id: "appearance",
        title: "Appearance & Fonts",
        subtitle: `${activePresetName} · ${activeFont.name}`,
        keywords: "theme color black white dark mode monochrome font typography segoe georgia serif sans",
        icon: Palette,
      },
      {
        id: "layout",
        title: "Layout & Navigation",
        subtitle: study.settings.sidebarAutoHide ? "Sidebar auto-hides on edge" : "Sidebar pinned open",
        keywords: "sidebar panel hover autohide pin layout startup screen",
        icon: LayoutPanelLeft,
      },
      {
        id: "profiles",
        title: "Profiles",
        subtitle: study.settings.profiles.length > 0 ? study.settings.profiles.map((p) => p.name).join(", ") : "No profiles yet",
        keywords: "name profile seat partner user switch",
        icon: Users,
      },
      {
        id: "quiz",
        title: "Quiz & Studying",
        subtitle: `${study.settings.count === 0 ? "All" : study.settings.count} questions · ${activeModeLabel}`,
        keywords: "length count quiz mcq tf identification short answer reveal feedback study",
        icon: CircleHelp,
      },
      {
        id: "sound",
        title: "Sound & Audio",
        subtitle: study.settings.soundCues
          ? `${SOUND_PACKS.find((s) => s.id === study.settings.soundPack)?.name ?? "Chime"} · ${study.settings.soundVolume}%`
          : "Muted",
        keywords: "sound audio volume mp3 wav ogg chime marimba pop retro upload mute flip",
        icon: Volume2,
      },
      {
        id: "shortcuts",
        title: "Keyboard Shortcuts",
        subtitle: study.settings.quizHotkeys ? "Hotkeys enabled" : "Quiz hotkeys muted",
        keywords: "keys hotkey keyboard shortcut ctrl k f11 space enter flag",
        icon: Keyboard,
      },
      {
        id: "accessibility",
        title: "Accessibility & Reading",
        subtitle: `${study.settings.readerWidth === "focused" ? "Focused width" : "Wide width"}${study.settings.highContrast ? " · High contrast" : ""}`,
        keywords: "motion contrast width reading accessibility focus borders",
        icon: Eye,
      },
      {
        id: "storage",
        title: "Storage & Diagnostics",
        subtitle: `${study.decks.length} decks · ${study.attempts.length} rounds stored locally`,
        keywords: "storage size kb mb clean prune cache flags checkmarks diagnostics",
        icon: HardDrive,
      },
      {
        id: "backup",
        title: "Backup & Sharing",
        subtitle: `${study.decks.length} deck${study.decks.length === 1 ? "" : "s"} saved offline`,
        keywords: "export import json backup merge replace share",
        icon: Database,
      },
      {
        id: "template",
        title: "AI Template",
        subtitle: "Download instructions & JSON schema",
        keywords: "ai template prompt instructions json pdf external",
        icon: FileCode2,
      },
      {
        id: "updates",
        title: "Updates & About",
        subtitle: `Hearth v${APP_VERSION}`,
        keywords: "version update github release changelog whats new check skip",
        icon: RefreshCw,
      },
      {
        id: "reset",
        title: "Reset & Data",
        subtitle: "Factory wipe everything on this PC",
        keywords: "wipe reset delete erase clear data factory",
        icon: Trash2,
        danger: true,
      },
    ],
    [
      activePresetName,
      activeFont.name,
      study.settings.sidebarAutoHide,
      study.settings.profiles,
      study.settings.count,
      study.decks.length,
      activeModeLabel,
    ],
  );

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.keywords.includes(q),
    );
  }, [categories, search]);

  async function handleCheckUpdate() {
    setUpdateStatus({ state: "checking" });
    const status = await checkForAppUpdate({ respectSkipped: false });
    setUpdateStatus(status);
    if (status.state === "available") {
      setModalState({ mode: "available", update: status.update });
    }
  }

  async function handleInstallUpdate(update: UpdateInfo) {
    setUpdateStatus({ state: "installing", progress: "Starting download…", update });
    const result = await installPendingUpdate((progress) => {
      setUpdateStatus({ state: "installing", progress, update });
    }, update);
    setModalState(null);
    if (result.ok) {
      setUpdateStatus({ state: "available", update });
      study.setNotice(result.message);
    } else {
      setUpdateStatus({ state: "unavailable", message: result.message });
    }
  }

  function pickPreset(presetId: (typeof THEME_PRESETS)[number]["id"]) {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    void study.patchSettings({
      themePreset: preset.id,
      customColors: { ...preset.colors },
    });
  }

  function updateColor(key: keyof ThemeColors, value: string) {
    void study.patchSettings({
      themePreset: "custom",
      customColors: {
        ...activeColors,
        [key]: value,
      },
    });
  }

  async function importBackup(file: File, mode: "merge" | "replace") {
    try {
      const extracted = await extractFileSafe(file);
      await study.importText(extracted.name, extracted.text, mode);
    } catch (error: unknown) {
      study.setNotice(error instanceof Error ? error.message : "Could not read that backup.");
    }
  }

  async function wipe() {
    if (phrase.trim().toUpperCase() !== "WIPE") {
      study.setNotice("Type WIPE to confirm.");
      return;
    }
    setWiping(true);
    try {
      await study.wipe();
      setPhrase("");
      setArmed(false);
    } catch (error: unknown) {
      study.setNotice(error instanceof Error ? error.message : "Could not wipe the desk.");
    } finally {
      setWiping(false);
    }
  }

  const modal = modalState ? (
    <UpdateModal
      update={modalState.update}
      mode={modalState.mode}
      history={modalState.mode === "whats-new" ? getUpdateLog() : undefined}
      installing={updateStatus.state === "installing"}
      progress={updateStatus.state === "installing" ? updateStatus.progress : undefined}
      onUpdateNow={() => {
        if (modalState.mode === "preview") {
          setModalState(null);
          return;
        }
        void handleInstallUpdate(modalState.update);
      }}
      onSkipVersion={() => {
        if (modalState.mode === "available") {
          skipVersion(modalState.update.version);
          setSkippedVer(modalState.update.version);
          study.setNotice(`Skipped v${modalState.update.version}.`);
        }
        setModalState(null);
      }}
      onDismiss={() => setModalState(null)}
    />
  ) : null;

  // Top-level Android-style Settings hub
  if (!activeCategory) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
        <header className="flex flex-col gap-1">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Settings</h1>
          <p className="text-sm text-muted">Customize Hearth offline on this PC.</p>
        </header>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search settings…"
            aria-label="Search settings"
            className={`${fieldClass} pl-10`}
          />
        </div>

        <div className="grid gap-2.5 md:grid-cols-2">
          {filteredCategories.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">
              No settings match &ldquo;{search}&rdquo;.
            </p>
          ) : (
            filteredCategories.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className="flex min-h-18 w-full items-center gap-4 rounded-2xl border border-line bg-sheet px-4 py-3 text-left transition-colors hover:border-accent hover:bg-paper"
                >
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                      cat.danger ? "bg-bad-soft text-bad" : "bg-paper text-ink"
                    }`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-base font-medium ${
                        cat.danger ? "text-bad" : "text-ink"
                      }`}
                    >
                      {cat.title}
                    </span>
                    <span className="block truncate text-xs text-muted">{cat.subtitle}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>

        {modal}
      </div>
    );
  }

  const activeMeta = categories.find((c) => c.id === activeCategory)!;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg pr-2 text-sm text-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Settings</span>
        </button>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
          {activeMeta.title}
        </h1>
      </div>

      {activeCategory === "appearance" ? (
        <div className="flex flex-col gap-6">
          <SwitchRow
            title="Dark mode (keeps your colorway)"
            description="Darkens backgrounds & cards while preserving your chosen accent and sidebar tint."
            checked={study.settings.darkMode}
            onToggle={() => void study.patchSettings({ darkMode: !study.settings.darkMode })}
          />
          <section className="flex flex-col gap-3 rounded-2xl border border-line bg-sheet p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {study.settings.customLogo ? (
                  <img
                    src={study.settings.customLogo}
                    alt="Current app logo"
                    className="size-12 rounded-xl border border-line bg-paper object-cover"
                  />
                ) : (
                  <span className="flex size-12 items-center justify-center rounded-xl border border-line bg-cover font-serif text-lg font-semibold text-[var(--color-cover-text)]">
                    H
                  </span>
                )}
                <div>
                  <h2 className="text-base font-medium text-ink">App logo</h2>
                  <p className="text-xs text-muted">
                    Shows in the sidebar, header, and startup screen (PNG, JPG, WebP, or SVG).
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-accent bg-paper px-3 text-xs font-medium text-accent">
                  <Camera className="size-3.5" aria-hidden="true" />
                  <span>{study.settings.customLogo ? "Change logo" : "Upload logo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      void readImageAsDataUrl(file, { maxSize: 256, preserveTransparency: true })
                        .then((dataUrl) => {
                          void study.patchSettings({ customLogo: dataUrl });
                          study.setNotice("Updated in-app logo.");
                        })
                        .catch((err: unknown) =>
                          study.setNotice(err instanceof Error ? err.message : "Could not load logo."),
                        );
                    }}
                  />
                </label>
                {study.settings.customLogo ? (
                  <Button
                    variant="quiet"
                    onClick={() => {
                      void study.patchSettings({ customLogo: undefined });
                      study.setNotice("Reset app logo to default.");
                    }}
                  >
                    Reset
                  </Button>
                ) : null}
              </div>
            </div>
            <p className="text-xs text-muted">
              Note: Windows bakes the desktop/taskbar <code className="font-mono">.exe</code> icon at build time — to change the Windows file icon itself, replace <code className="font-mono">src-tauri/icons/icon.ico</code> and <code className="font-mono">icon.png</code> before building a release.
            </p>
          </section>
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-ink">Font style</h2>
                <p className="text-xs text-muted">100% offline fonts built into Windows &amp; Hearth.</p>
              </div>
              <Button
                variant="quiet"
                onClick={() => void study.patchSettings({ fontPreset: defaultSettings.fontPreset })}
              >
                Reset font
              </Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {FONT_PRESETS.map((font) => {
                const on = study.settings.fontPreset === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => void study.patchSettings({ fontPreset: font.id })}
                    className={`flex flex-col gap-1 rounded-2xl border bg-sheet p-4 text-left transition-colors ${
                      on ? "border-accent" : "border-line hover:border-accent"
                    }`}
                  >
                    <span className="text-lg font-medium text-ink" style={{ fontFamily: font.serif }}>
                      {font.name}
                      {on ? <span className="ml-2 text-xs font-normal text-accent">Active</span> : null}
                    </span>
                    <span className="text-xs text-muted" style={{ fontFamily: font.sans }}>
                      {font.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3 border-t border-line pt-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-ink">Color theme</h2>
                <p className="text-xs text-muted">Black &amp; White default, or switch to a custom colorway.</p>
              </div>
              <Button
                variant="quiet"
                onClick={() =>
                  void study.patchSettings({
                    themePreset: defaultSettings.themePreset,
                    customColors: { ...defaultThemeColors },
                  })
                }
              >
                Reset colors
              </Button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {THEME_PRESETS.map((preset) => {
                const on = study.settings.themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickPreset(preset.id)}
                    className={`flex flex-col gap-2.5 rounded-2xl border bg-sheet p-4 text-left transition-colors ${
                      on ? "border-accent" : "border-line hover:border-accent"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {(["cover", "accent", "paper", "sheet", "ink"] as const).map((key) => (
                        <span
                          key={key}
                          className="size-5 rounded-full border border-line"
                          style={{ backgroundColor: preset.colors[key] }}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {preset.name}
                        {on ? <span className="ml-2 text-xs text-accent">Active</span> : null}
                      </p>
                      <p className="text-xs text-muted">{preset.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-sheet p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">Custom swatches</p>
              <span className="text-xs text-muted">
                {study.settings.themePreset === "custom" ? "Custom active" : "Pick any color"}
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {COLOR_FIELDS.map((field) => (
                <label
                  key={field.key}
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3 py-2"
                >
                  <span>
                    <span className="block text-sm font-medium text-ink">{field.label}</span>
                    <span className="block text-xs text-muted">{field.hint}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs uppercase text-muted">
                      {activeColors[field.key]}
                    </span>
                    <input
                      type="color"
                      value={activeColors[field.key]}
                      onChange={(event) => updateColor(field.key, event.target.value)}
                      aria-label={`${field.label} color`}
                      className="size-8 cursor-pointer rounded-lg border border-line bg-transparent p-0"
                    />
                  </span>
                </label>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {activeCategory === "layout" ? (
        <div className="flex flex-col gap-3">
          <SwitchRow
            title="Auto-hide sidebar on desktop"
            description="Keeps the full page clear; hover near the left edge to pop the menu open."
            checked={study.settings.sidebarAutoHide}
            onToggle={() =>
              void study.patchSettings({ sidebarAutoHide: !study.settings.sidebarAutoHide })
            }
          />
          <SwitchRow
            title="Play startup animation"
            description="Shows your active logo, theme, and name briefly when Hearth opens (click to skip)."
            checked={study.settings.startupAnimation}
            onToggle={() =>
              void study.patchSettings({ startupAnimation: !study.settings.startupAnimation })
            }
          />
          <SwitchRow
            title="Subtle sound cues"
            description="Plays gentle Web Audio chimes for right, wrong, and finished rounds (0 KB audio files)."
            checked={study.settings.soundCues}
            onToggle={() =>
              void study.patchSettings({ soundCues: !study.settings.soundCues })
            }
          />
          <div className="grid gap-3 rounded-2xl border border-line bg-sheet p-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
              Text size
              <select
                value={study.settings.textSize}
                onChange={(event) =>
                  void study.patchSettings({
                    textSize: event.target.value as "compact" | "default" | "large",
                  })
                }
                className={fieldClass}
              >
                <option value="compact">Compact (14px)</option>
                <option value="default">Default (15px)</option>
                <option value="large">Reading (17px)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
              Corner style
              <select
                value={study.settings.cornerStyle}
                onChange={(event) =>
                  void study.patchSettings({
                    cornerStyle: event.target.value as "sharp" | "soft" | "round",
                  })
                }
                className={fieldClass}
              >
                <option value="sharp">Sharp</option>
                <option value="soft">Soft (Default)</option>
                <option value="round">Round</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
              Daily goal
              <select
                value={study.settings.dailyGoal}
                onChange={(event) =>
                  void study.patchSettings({ dailyGoal: Number(event.target.value) })
                }
                className={fieldClass}
              >
                {[10, 20, 30, 50, 100].map((goal) => (
                  <option key={goal} value={goal}>
                    {goal} questions / day
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Button variant="ghost" className="self-start" onClick={study.switchProfile}>
            Return to startup profile picker
          </Button>
        </div>
      ) : null}

      {activeCategory === "profiles" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            {study.settings.profiles.map((profile) => {
              const initial = profile.name.trim().charAt(0).toUpperCase() || "?";
              const isActive = study.activeProfile?.id === profile.id;
              return (
                <div
                  key={profile.id}
                  className={`flex flex-wrap items-center gap-3 rounded-2xl border bg-sheet p-4 ${
                    isActive ? "border-accent" : "border-line"
                  }`}
                >
                  <label className="relative flex size-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line bg-paper text-ink hover:border-accent">
                    {profile.avatar ? (
                      <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
                    ) : (
                      <span className="font-serif text-lg font-semibold">{initial}</span>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        void readImageAsDataUrl(file, { maxSize: 256, preserveTransparency: false })
                          .then((dataUrl) => study.updateProfile(profile.id, { avatar: dataUrl }))
                          .then(() => study.setNotice(`Updated photo for ${profile.name}.`))
                          .catch((err: unknown) =>
                            study.setNotice(err instanceof Error ? err.message : "Could not load photo."),
                          );
                      }}
                    />
                  </label>
                  <div className="min-w-40 flex-1">
                    <input
                      className={fieldClass}
                      value={profile.name}
                      maxLength={32}
                      aria-label={`Profile name for ${profile.name}`}
                      onChange={(event) =>
                        void study.updateProfile(profile.id, { name: event.target.value })
                      }
                    />
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                      {isActive ? <span className="font-medium text-accent">Active</span> : null}
                      {profile.avatar ? (
                        <button
                          type="button"
                          onClick={() => void study.updateProfile(profile.id, { avatar: null })}
                          className="hover:text-ink"
                        >
                          Remove photo
                        </button>
                      ) : (
                        <span>Tap avatar to add photo</span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {!isActive ? (
                      <Button
                        variant="ghost"
                        onClick={() => void study.patchSettings({ activeProfileId: profile.id })}
                      >
                        Use
                      </Button>
                    ) : null}
                    <Button
                      variant="quiet"
                      onClick={() => {
                        void study.deleteProfile(profile.id);
                        study.setNotice(`Removed profile ${profile.name}.`);
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-sheet p-4">
            <Field label="Add new profile">
              <div className="flex flex-wrap gap-2">
                <input
                  className={`${fieldClass} min-w-48 flex-1`}
                  value={newProfileName}
                  maxLength={32}
                  placeholder="Enter profile name"
                  onChange={(event) => setNewProfileName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && newProfileName.trim()) {
                      event.preventDefault();
                      const createdName = newProfileName.trim();
                      setNewProfileName("");
                      void study.createProfile(createdName).then(() =>
                        study.setNotice(`Added profile ${createdName}.`),
                      );
                    }
                  }}
                />
                <Button
                  disabled={!newProfileName.trim()}
                  onClick={() => {
                    const createdName = newProfileName.trim();
                    if (!createdName) return;
                    setNewProfileName("");
                    void study.createProfile(createdName).then(() =>
                      study.setNotice(`Added profile ${createdName}.`),
                    );
                  }}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
            </Field>
            <Button variant="ghost" className="self-start" onClick={study.switchProfile}>
              Switch on startup page
            </Button>
          </div>
        </div>
      ) : null}

      {activeCategory === "quiz" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-4">
            <p className="text-sm font-medium text-ink">Default quiz length</p>
            <div className="flex flex-wrap gap-2">
              {QUIZ_LENGTHS.map((count) => (
                <Button
                  key={count}
                  variant={study.settings.count === count ? "primary" : "ghost"}
                  onClick={() => void study.patchSettings({ count })}
                >
                  {count}
                </Button>
              ))}
              <Button
                variant={study.settings.count === 0 ? "primary" : "ghost"}
                onClick={() => void study.patchSettings({ count: 0 })}
              >
                All
              </Button>
            </div>
            <p className="text-xs text-muted">
              Overrides the question count in any imported JSON. Larger banks rotate unseen questions first automatically.
            </p>
          </div>

          <label className="flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-4">
            <span className="text-sm font-medium text-ink">Default question types</span>
            <select
              value={study.settings.questionMode}
              onChange={(event) => {
                const next = event.target.value as QuestionMode;
                void study.patchSettings({
                  questionMode: next,
                  includeIdentification: next === "all" || next === "short",
                });
              }}
              aria-label="Default question types"
              className={fieldClass}
            >
              {QUESTION_MODES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
            <span className="text-xs text-muted">
              Choose Mixed, Multiple choice only, True / False only, or Identification only.
            </span>
          </label>

          <SwitchRow
            title="Show answer after each question"
            description="Off means you only see your score at the end of the round."
            checked={study.settings.reveal}
            onToggle={() => void study.patchSettings({ reveal: !study.settings.reveal })}
          />
          <SwitchRow
            title="Show topic hints during quiz"
            description="Turn off to hide the question topic tag for stricter blind exam practice."
            checked={study.settings.showQuizTopic}
            onToggle={() => void study.patchSettings({ showQuizTopic: !study.settings.showQuizTopic })}
          />
          <div className="grid gap-3 rounded-2xl border border-line bg-sheet p-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
              Default Exam timer
              <select
                value={study.settings.defaultTimerMinutes}
                onChange={(event) =>
                  void study.patchSettings({ defaultTimerMinutes: Number(event.target.value) })
                }
                className={fieldClass}
              >
                <option value={0}>No timer (untimed)</option>
                <option value={10}>10 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
              Auto-advance after right answer
              <select
                value={study.settings.autoAdvanceSec}
                onChange={(event) =>
                  void study.patchSettings({ autoAdvanceSec: Number(event.target.value) })
                }
                className={fieldClass}
              >
                <option value={0}>Off (press Enter / Next)</option>
                <option value={1}>After 1 second</option>
                <option value={2}>After 2 seconds</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Optional Study Tools (v1.1.1)</p>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SwitchRow
                  title="Confidence rating (Sure / Guessed)"
                  description="Shows optional Sure / Guessed pills on quizzes to spot lucky guesses."
                  checked={study.settings.confidenceRating}
                  onToggle={() => void study.patchSettings({ confidenceRating: !study.settings.confidenceRating })}
                />
              </div>
              <TutorialButton onClick={() => study.openFeatureTutorial("confidenceRating", "Confidence Rating")} />
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SwitchRow
                  title="Strike-through / eliminate choices"
                  description="Right-click or tap the X beside MCQ options to cross out distractors."
                  checked={study.settings.strikeThroughChoices}
                  onToggle={() => void study.patchSettings({ strikeThroughChoices: !study.settings.strikeThroughChoices })}
                />
              </div>
              <TutorialButton onClick={() => study.openFeatureTutorial("strikeThroughChoices", "Strike-Through Choices")} />
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SwitchRow
                  title="Typo-tolerant Identification grading"
                  description="Accepts minor 1–2 letter typos on longer typed Identification answers."
                  checked={study.settings.typoTolerantId}
                  onToggle={() => void study.patchSettings({ typoTolerantId: !study.settings.typoTolerantId })}
                />
              </div>
              <TutorialButton onClick={() => study.openFeatureTutorial("typoTolerantId", "Typo Tolerance")} />
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SwitchRow
                  title="Show personal hints in quizzes"
                  description="Displays a subtle Hint pill on questions where you saved a personal note."
                  checked={study.settings.showHintsInQuiz}
                  onToggle={() => void study.patchSettings({ showHintsInQuiz: !study.settings.showHintsInQuiz })}
                />
              </div>
              <TutorialButton onClick={() => study.openFeatureTutorial("showHintsInQuiz", "Personal Hints")} />
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SwitchRow
                  title="Combo / Fever effects"
                  description="Escalating chime pitch and warm border glow at 5, 10, and 15 streaks."
                  checked={study.settings.comboEffects}
                  onToggle={() => void study.patchSettings({ comboEffects: !study.settings.comboEffects })}
                />
              </div>
              <TutorialButton onClick={() => study.openFeatureTutorial("comboEffects", "Combo Effects")} />
            </div>
          </div>
        </div>
      ) : null}

      {activeCategory === "sound" ? (
        <div className="flex flex-col gap-4">
          <SoundPanel study={study} />
          <AmbientAudioPanel study={study} />
        </div>
      ) : null}

      {activeCategory === "shortcuts" ? <KeybindsPanel study={study} /> : null}

      {activeCategory === "accessibility" ? (
        <div className="flex flex-col gap-3">
          <SwitchRow
            title="Reduce motion"
            description="Disables UI transitions and startup animation inside Hearth."
            checked={study.settings.reduceMotion}
            onToggle={() => void study.patchSettings({ reduceMotion: !study.settings.reduceMotion })}
          />
          <SwitchRow
            title="High-contrast borders"
            description="Makes card outlines and dividers sharper for low-brightness studying."
            checked={study.settings.highContrast}
            onToggle={() => void study.patchSettings({ highContrast: !study.settings.highContrast })}
          />
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SwitchRow
                title="Keyboard navigation inside Reader"
                description="Enables J / K (jump sections), M (mark done), and / (search) in Reading view."
                checked={study.settings.readerHotkeys}
                onToggle={() => void study.patchSettings({ readerHotkeys: !study.settings.readerHotkeys })}
              />
            </div>
            <TutorialButton onClick={() => study.openFeatureTutorial("readerHotkeys", "Reader Hotkeys")} />
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SwitchRow
                title="Compact mini-window layout"
                description="Tightens padding so Hearth sits cleanly beside your PDF notes or browser."
                checked={study.settings.miniMode}
                onToggle={() => void study.patchSettings({ miniMode: !study.settings.miniMode })}
              />
            </div>
            <TutorialButton onClick={() => study.openFeatureTutorial("miniMode", "Mini-Window Mode")} />
          </div>
          <label className="flex flex-col gap-1.5 rounded-2xl border border-line bg-sheet p-4 text-xs font-medium text-muted">
            Reader width
            <select
              value={study.settings.readerWidth}
              onChange={(event) =>
                void study.patchSettings({
                  readerWidth: event.target.value as "focused" | "wide",
                })
              }
              className={fieldClass}
            >
              <option value="wide">Wide (default desktop spread)</option>
              <option value="focused">Focused (narrower book-like column)</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-sheet p-4">
            <div>
              <p className="text-sm font-medium text-ink">Guided walkthrough</p>
              <p className="text-xs text-muted">Replay the interactive onboarding tour anytime.</p>
            </div>
            <Button variant="ghost" onClick={study.startFullTour}>
              Replay quick tour
            </Button>
          </div>
        </div>
      ) : null}

      {activeCategory === "storage" ? (
        <StoragePanel study={study} />
      ) : null}

      {activeCategory === "backup" ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-4">
          <p className="text-sm text-muted">
            Save a JSON snapshot of your decks and scores. Use <strong>Merge backup</strong> when your partner sends you theirs so nothing on your PC gets erased.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              disabled={study.attempts.length === 0}
              onClick={() => {
                const header = "date,profile,deck,score,total,percent";
                const rows = study.attempts.map((a) => {
                  const pct = a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
                  const safeDeck = `"${a.deckTitle.replace(/"/g, '""')}"`;
                  const safeSeat = `"${a.seat.replace(/"/g, '""')}"`;
                  return `${new Date(a.finishedAt).toISOString()},${safeSeat},${safeDeck},${a.score},${a.total},${pct}`;
                });
                const csv = [header, ...rows].join("\n");
                void downloadText("hearth-scores.csv", csv, "text/csv")
                  .then((outcome) => {
                    if (outcome === "saved") study.setNotice("Exported hearth-scores.csv.");
                  })
                  .catch(() => study.setNotice("Could not export scores CSV."));
              }}
            >
              Export scores CSV
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const payload = JSON.stringify(
                  {
                    version: 1,
                    decks: study.decks,
                    attempts: study.attempts,
                    settings: study.settings,
                  },
                  null,
                  2,
                );
                void downloadText("hearth-backup.json", payload, "application/json")
                  .then((outcome) => {
                    if (outcome === "saved") study.setNotice("Saved hearth-backup.json.");
                  })
                  .catch(() => study.setNotice("Could not save the backup file."));
              }}
            >
              <Download className="size-4" aria-hidden="true" />
              Download backup
            </Button>
            <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-accent bg-paper px-4 text-sm font-medium text-accent">
              Merge backup
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importBackup(file, "merge");
                }}
              />
            </label>
            <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-paper px-4 text-sm font-medium">
              Replace everything
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importBackup(file, "replace");
                }}
              />
            </label>
          </div>
        </div>
      ) : null}

      {activeCategory === "template" ? (
        <TemplateConfigurator onNotice={(msg) => study.setNotice(msg)} />
      ) : null}

      {activeCategory === "updates" ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-4">
          <p className="text-sm text-muted">
            Hearth v{APP_VERSION}. Studying always works offline — launch checks stay silent if you have no Wi-Fi or skip a version.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              disabled={updateStatus.state === "checking" || updateStatus.state === "installing"}
              onClick={() => void handleCheckUpdate()}
            >
              {updateStatus.state === "checking" ? "Checking…" : "Check for updates"}
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                setModalState({
                  mode: "whats-new",
                  update: {
                    version: APP_VERSION,
                    date: APP_RELEASE_DATE,
                    notes: CURRENT_RELEASE_NOTES,
                    sections: parseReleaseNotes(CURRENT_RELEASE_NOTES),
                  },
                })
              }
            >
              What&apos;s new
            </Button>
            <Button
              variant="quiet"
              onClick={() =>
                setModalState({
                  mode: "preview",
                  update: {
                    version: "1.0.6",
                    date: APP_RELEASE_DATE,
                    notes: PREVIEW_UPDATE_NOTES,
                    sections: parseReleaseNotes(PREVIEW_UPDATE_NOTES),
                  },
                })
              }
            >
              Preview update popup
            </Button>
            {updateStatus.state === "available" ? (
              <Button onClick={() => setModalState({ mode: "available", update: updateStatus.update })}>
                View v{updateStatus.update.version}
              </Button>
            ) : null}
          </div>
          {skippedVer ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>Skipped v{skippedVer} on launch.</span>
              <button
                type="button"
                className="font-medium text-accent underline-offset-2 hover:underline"
                onClick={() => {
                  clearSkippedVersion();
                  setSkippedVer(null);
                  study.setNotice(`Cleared skip for v${skippedVer}.`);
                }}
              >
                Reset skip
              </button>
            </div>
          ) : null}
          {updateStatus.state === "up-to-date" ? (
            <p className="text-sm text-good">You are on the latest version (v{APP_VERSION}).</p>
          ) : null}
          {updateStatus.state === "installing" ? (
            <p className="text-sm text-muted">{updateStatus.progress}</p>
          ) : null}
          {updateStatus.state === "unavailable" ? (
            <p className="text-sm text-muted">{updateStatus.message}</p>
          ) : null}
        </div>
      ) : null}

      {activeCategory === "reset" ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-bad bg-bad-soft p-4">
          <h2 className="text-base font-medium text-bad">Factory wipe</h2>
          <p className="text-sm text-ink">
            Erases every deck, question, score, and name on this device. This cannot be undone.
          </p>
          {armed ? (
            <div className="flex flex-col gap-3">
              <label className="text-sm font-medium text-ink" htmlFor="wipe-phrase">
                Type WIPE
              </label>
              <input
                id="wipe-phrase"
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                className={fieldClass}
                autoComplete="off"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  disabled={wiping || phrase.trim().toUpperCase() !== "WIPE"}
                  onClick={() => void wipe()}
                >
                  {wiping ? "Wiping…" : "Erase everything"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setArmed(false);
                    setPhrase("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" className="self-start" onClick={() => setArmed(true)}>
              Factory wipe
            </Button>
          )}
        </section>
      ) : null}

      {modal}
    </div>
  );
}

function SwitchRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-line bg-sheet px-4 py-3 text-left"
    >
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="text-xs text-muted">{description}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full ${checked ? "bg-accent" : "bg-line"}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-sheet ${checked ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

async function extractFileSafe(file: File): Promise<{ name: string; text: string }> {
  const name = file.name || "backup.json";
  const text = await file.text();
  if (!text.trim()) throw new Error("That file is empty.");
  const extracted = extractString(name, text);
  return { name: extracted.name, text: extracted.text };
}


const SHARED_ENCODER = new TextEncoder();

function StoragePanel({ study }: { study: ReturnType<typeof useStudy> }) {
  const sizes = useMemo(() => {
    const bytes = (value: unknown) => SHARED_ENCODER.encode(JSON.stringify(value ?? "")).length;
    const fmt = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`);
    const decksB = bytes(study.decks);
    const attemptsB = bytes(study.attempts);
    const mediaB = bytes({ logo: study.settings.customLogo, avatars: study.settings.profiles.map((p) => p.avatar) });
    const logB = (() => {
      try {
        return bytes(window.localStorage.getItem("hearth:update-log") ?? "");
      } catch {
        return 0;
      }
    })();
    return {
      decks: fmt(decksB),
      attempts: fmt(attemptsB),
      media: fmt(mediaB),
      log: fmt(logB),
      total: fmt(decksB + attemptsB + mediaB + logB),
    };
  }, [study.decks, study.attempts, study.settings.customLogo, study.settings.profiles]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-sheet p-3">
          <p className="text-xs text-muted">Total estimate</p>
          <p className="font-serif text-2xl tabular-nums text-ink">{sizes.total}</p>
        </div>
        <div className="rounded-2xl border border-line bg-sheet p-3">
          <p className="text-xs text-muted">Decks</p>
          <p className="font-serif text-2xl tabular-nums text-ink">{sizes.decks}</p>
        </div>
        <div className="rounded-2xl border border-line bg-sheet p-3">
          <p className="text-xs text-muted">Score history</p>
          <p className="font-serif text-2xl tabular-nums text-ink">{sizes.attempts}</p>
        </div>
        <div className="rounded-2xl border border-line bg-sheet p-3">
          <p className="text-xs text-muted">Logo & avatars</p>
          <p className="font-serif text-2xl tabular-nums text-ink">{sizes.media}</p>
        </div>
        <div className="rounded-2xl border border-line bg-sheet p-3">
          <p className="text-xs text-muted">Update log</p>
          <p className="font-serif text-2xl tabular-nums text-ink">{sizes.log}</p>
        </div>
        <div className="rounded-2xl border border-line bg-sheet p-3">
          <p className="text-xs text-muted">Flagged / Read</p>
          <p className="font-serif text-2xl tabular-nums text-ink">
            {study.settings.flaggedIds.length} / {study.settings.readSectionIds.length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-sheet p-4">
        <Button
          variant="ghost"
          disabled={study.settings.flaggedIds.length === 0}
          onClick={() => {
            void study.patchSettings({ flaggedIds: [] });
            study.setNotice("Cleared all flagged questions.");
          }}
        >
          Clear flagged ({study.settings.flaggedIds.length})
        </Button>
        <Button
          variant="ghost"
          disabled={study.settings.readSectionIds.length === 0}
          onClick={() => {
            void study.patchSettings({ readSectionIds: [] });
            study.setNotice("Cleared all Read checkmarks.");
          }}
        >
          Clear read checkmarks ({study.settings.readSectionIds.length})
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            try {
              window.localStorage.removeItem("hearth:paused-quiz");
            } catch {
              // ignore
            }
            study.setNotice("Cleared any saved unfinished quiz.");
          }}
        >
          Clear unfinished quiz
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            void study.pruneOldAttempts(90).then((removed) => {
              study.setNotice(
                removed > 0
                  ? `Pruned ${removed} round${removed === 1 ? "" : "s"} older than 90 days.`
                  : "No rounds older than 90 days to remove.",
              );
            });
          }}
        >
          Prune rounds &gt; 90 days
        </Button>
      </div>
    </div>
  );
}


function KeybindsPanel({ study }: { study: ReturnType<typeof useStudy> }) {
  const [capturing, setCapturing] = useState<KeybindAction | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!capturing) return;
    const action = capturing;
    function onKey(event: KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") {
        setCapturing(null);
        setWarning(null);
        return;
      }
      const combo = formatKeyEvent(event);
      if (!combo) return;
      const conflict = KEYBIND_LABELS.find(
        (item) =>
          item.action !== action &&
          study.settings.keybinds[item.action].toLowerCase() === combo.toLowerCase(),
      );
      if (conflict) {
        setWarning(`${displayKeybind(combo)} is already bound to “${conflict.label}”. Pick another key or swap it.`);
      } else {
        setWarning(null);
      }
      void study.patchSettings({
        keybinds: { ...study.settings.keybinds, [action]: combo },
      });
      setCapturing(null);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capturing, study]);

  return (
    <div className="flex flex-col gap-4">
      <SwitchRow
        title="Enable quiz & flashcard hotkeys"
        description="Turn off if you prefer clicking without accidental key presses."
        checked={study.settings.quizHotkeys}
        onToggle={() => void study.patchSettings({ quizHotkeys: !study.settings.quizHotkeys })}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">
          Click any key pill below, then press the new key or shortcut (Esc cancels).
        </p>
        <Button
          variant="ghost"
          onClick={() => {
            void study.patchSettings({ keybinds: { ...DEFAULT_KEYBINDS } });
            setWarning(null);
            setCapturing(null);
            study.setNotice("Reset all keybinds to defaults.");
          }}
        >
          Reset defaults
        </Button>
      </div>
      {warning ? (
        <p className="rounded-xl border border-bad bg-bad-soft px-3 py-2 text-xs text-bad">
          {warning}
        </p>
      ) : null}
      <div className="overflow-hidden rounded-2xl border border-line bg-sheet">
        {KEYBIND_LABELS.map((item) => {
          const isCapturing = capturing === item.action;
          const binding = study.settings.keybinds[item.action];
          return (
            <div
              key={item.action}
              className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4 py-2 text-sm last:border-b-0"
            >
              <div className="min-w-0">
                <p className="text-ink">{item.label}</p>
                <p className="text-xs text-muted">{item.scope}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWarning(null);
                  setCapturing(isCapturing ? null : item.action);
                }}
                className={`min-h-8 shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition ${
                  isCapturing
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-paper text-ink hover:border-accent"
                }`}
              >
                {isCapturing ? "Press a key…" : displayKeybind(binding)}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SoundPanel({ study }: { study: ReturnType<typeof useStudy> }) {
  const cues: { key: "correct" | "wrong" | "done"; label: string }[] = [
    { key: "correct", label: "Correct answer" },
    { key: "wrong", label: "Wrong answer" },
    { key: "done", label: "Round complete" },
  ];

  function handleUpload(cue: "correct" | "wrong" | "done", file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_SOUND_BYTES) {
      study.setNotice("Audio clip must be 2 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl.startsWith("data:audio/")) {
        study.setNotice("Please choose an .mp3, .wav, or .ogg audio file.");
        return;
      }
      void study.patchSettings({
        soundCues: true,
        customSounds: { ...study.settings.customSounds, [cue]: dataUrl },
      });
      study.setNotice(`Saved custom sound for ${cue}.`);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex flex-col gap-4">
      <SwitchRow
        title="Enable sound cues"
        description="Plays subtle feedback chimes (or your uploaded clips) during quizzes and flashcards."
        checked={study.settings.soundCues}
        onToggle={() => void study.patchSettings({ soundCues: !study.settings.soundCues })}
      />
      <SwitchRow
        title="Flashcard flip sound"
        description="Soft subtle tap when flipping a flashcard."
        checked={study.settings.soundFlip}
        onToggle={() => void study.patchSettings({ soundFlip: !study.settings.soundFlip })}
      />

      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-ink">Volume</span>
          <span className="tabular-nums text-muted">{study.settings.soundVolume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={study.settings.soundVolume}
          onChange={(event) =>
            void study.patchSettings({ soundVolume: Number(event.target.value) })
          }
          aria-label="Sound volume"
          className="w-full accent-[var(--color-accent)]"
        />
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-4">
        <p className="text-sm font-medium text-ink">Built-in synth sound pack (0 KB)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SOUND_PACKS.map((pack) => {
            const active = study.settings.soundPack === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => {
                  void study.patchSettings({ soundPack: pack.id as SoundPackId });
                  playSound("correct", { pack: pack.id as SoundPackId, volume: study.settings.soundVolume });
                }}
                aria-pressed={active}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                  active ? "border-accent bg-paper" : "border-line bg-paper/60 hover:border-accent"
                }`}
              >
                <span className="text-sm font-medium text-ink">{pack.name}</span>
                <span className="text-xs text-muted">{pack.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-sheet p-4">
        <div>
          <p className="text-sm font-medium text-ink">Custom audio clips (optional)</p>
          <p className="text-xs text-muted">Upload your own .mp3, .wav, or .ogg files (up to 2 MB each, stored offline).</p>
        </div>
        {cues.map(({ key, label }) => {
          const hasCustom = Boolean(study.settings.customSounds?.[key]);
          return (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 first:border-t-0 first:pt-0"
            >
              <span className="text-sm text-ink">
                {label}{" "}
                <span className="text-xs text-muted">{hasCustom ? "(custom)" : "(built-in)"}</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="ghost"
                  onClick={() =>
                    playSound(key, {
                      pack: study.settings.soundPack,
                      volume: study.settings.soundVolume,
                      customSounds: study.settings.customSounds,
                    })
                  }
                >
                  Test
                </Button>
                <label className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-line bg-paper px-3 text-xs font-medium text-ink hover:border-accent">
                  Upload
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg"
                    className="sr-only"
                    onChange={(event) => {
                      handleUpload(key, event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
                {hasCustom ? (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const next = { ...study.settings.customSounds };
                      delete next[key];
                      void study.patchSettings({ customSounds: next });
                      study.setNotice(`Reset ${label} sound to built-in.`);
                    }}
                  >
                    Reset
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TemplateConfigurator({ onNotice }: { onNotice: (msg: string) => void }) {
  const [primary, setPrimary] = useState<TemplatePrimary>("mcq");
  const subPresets = getPresetsForPrimary(primary);
  const [presetId, setPresetId] = useState<string>(subPresets[0]?.id ?? "mcq-75-tf-25");

  const activePreset = subPresets.some((p) => p.id === presetId)
    ? getTemplatePreset(presetId)
    : subPresets[0]!;

  function handlePrimaryChange(next: TemplatePrimary) {
    setPrimary(next);
    const nextList = getPresetsForPrimary(next);
    if (nextList[0]) {
      setPresetId(nextList[0].id);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-4">
      <p className="text-sm text-muted">
        Pick your question format and ratio before downloading. Hearth generates matching AI instructions and a JSON template with full source-fidelity reviewer rules, unsegregated difficulty mix, I–IV statement MCQs, option-length parity, and alias-friendly identification grading.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          Primary type
          <select
            value={primary}
            onChange={(event) => handlePrimaryChange(event.target.value as TemplatePrimary)}
            className={fieldClass}
          >
            {TEMPLATE_PRIMARIES.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          Mix / ratio
          <select
            value={activePreset.id}
            onChange={(event) => setPresetId(event.target.value)}
            className={fieldClass}
          >
            {subPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="rounded-xl border border-line bg-paper px-3 py-2 text-xs text-muted">
        Selected split: <span className="font-medium text-ink">{activePreset.summary}</span>
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            const filename = `hearth-template-${activePreset.fileSlug}.json`;
            void downloadText(filename, buildTemplateJson(activePreset.id), "application/json")
              .then((outcome) => {
                if (outcome === "saved") onNotice(`Saved ${filename}.`);
              })
              .catch(() => onNotice(`Could not save ${filename}.`));
          }}
        >
          Download JSON template
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            const filename = `hearth-instructions-${activePreset.fileSlug}.txt`;
            void downloadText(filename, buildTemplateInstructions(activePreset.id), "text/plain")
              .then((outcome) => {
                if (outcome === "saved") onNotice(`Saved ${filename}.`);
              })
              .catch(() => onNotice(`Could not save ${filename}.`));
          }}
        >
          Download instructions
        </Button>
      </div>
    </div>
  );
}

function AmbientAudioPanel({ study }: { study: ReturnType<typeof useStudy> }) {
  const [ambientClips, setAmbientClips] = useState<StoredAudioMeta[]>([]);
  const [sfxClips, setSfxClips] = useState<StoredAudioMeta[]>([]);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);

  async function refresh() {
    const [amb, sfx] = await Promise.all([listAudioClips("ambient"), listAudioClips("sfx")]);
    setAmbientClips(amb);
    setSfxClips(sfx);
  }

  useEffect(() => {
    void refresh();
  }, []);

  const ambUsed = ambientClips.reduce((sum, c) => sum + c.size, 0);
  const sfxUsed = sfxClips.reduce((sum, c) => sum + c.size, 0);
  const limitLabel = `${Math.round(AUDIO_POOL_LIMIT_BYTES / (1024 * 1024))} MB`;

  async function handleUpload(pool: "ambient" | "sfx", file: File) {
    setBusyMsg(`Saving ${file.name}…`);
    const res = await saveAudioClip(pool, file);
    setBusyMsg(null);
    if (!res.ok) {
      study.setNotice(res.error);
      return;
    }
    await refresh();
    if (pool === "ambient") {
      void study.patchSettings({ ambientKind: "custom", ambientTrackId: res.meta.id });
    }
    study.setNotice(`Added "${res.meta.name}" to your ${pool === "ambient" ? "ambient" : "SFX"} pool.`);
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-sheet p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium text-ink">Ambient Focus Audio</h3>
          <p className="text-xs text-muted">
            Zero-byte built-in Web Audio atmospheres plus IndexedDB custom audio pools (outside localStorage).
          </p>
        </div>
        <TutorialButton onClick={() => study.openFeatureTutorial("ambientAudio", "Ambient Audio")} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
          Soundscape
          <select
            value={study.settings.ambientKind}
            onChange={(event) => {
              const kind = event.target.value as AmbientKind;
              void study.patchSettings({ ambientKind: kind });
            }}
            className={fieldClass}
          >
            {AMBIENT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} — {opt.hint}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
          Ambient volume ({study.settings.ambientVolume}%)
          <input
            type="range"
            min={0}
            max={100}
            value={study.settings.ambientVolume}
            onChange={(event) => void study.patchSettings({ ambientVolume: Number(event.target.value) })}
            className="mt-2 accent-[var(--color-accent)]"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-paper p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">Ambient pool</span>
            <span className="tabular-nums text-muted">{formatBytesCompact(ambUsed)} / {limitLabel}</span>
          </div>
          <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-line bg-sheet px-3 py-2 text-xs font-medium text-ink hover:border-accent">
            Upload ambient audio
            <input
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void handleUpload("ambient", file);
              }}
            />
          </label>
          {ambientClips.map((clip) => (
            <div key={clip.id} className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => void study.patchSettings({ ambientKind: "custom", ambientTrackId: clip.id })}
                className={`min-w-0 flex-1 truncate text-left ${study.settings.ambientTrackId === clip.id && study.settings.ambientKind === "custom" ? "font-medium text-accent" : "text-ink"}`}
              >
                {clip.name}
              </button>
              <span className="tabular-nums text-muted">{formatBytesCompact(clip.size)}</span>
              <button
                type="button"
                onClick={() => void deleteAudioClip(clip.id).then(refresh)}
                className="text-muted hover:text-bad"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-line bg-paper p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">SFX pool (IndexedDB)</span>
            <span className="tabular-nums text-muted">{formatBytesCompact(sfxUsed)} / {limitLabel}</span>
          </div>
          <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-line bg-sheet px-3 py-2 text-xs font-medium text-ink hover:border-accent">
            Upload SFX clip
            <input
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void handleUpload("sfx", file);
              }}
            />
          </label>
          {sfxClips.map((clip) => (
            <div key={clip.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 flex-1 truncate text-ink">{clip.name}</span>
              <span className="tabular-nums text-muted">{formatBytesCompact(clip.size)}</span>
              <button
                type="button"
                onClick={() => void deleteAudioClip(clip.id).then(refresh)}
                className="text-muted hover:text-bad"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {busyMsg ? <p className="text-xs text-accent">{busyMsg}</p> : null}
    </div>
  );
}
