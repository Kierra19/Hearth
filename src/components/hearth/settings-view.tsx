import { useState } from "react";
import { downloadText } from "@/lib/study/export-html";
import { TEMPLATE_JSON, TEMPLATE_TXT } from "@/lib/study/template";
import { extractString } from "@/lib/study/text";
import { resolveThemeColors, THEME_PRESETS } from "@/lib/study/themes";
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
import { defaultThemeColors, QUESTION_MODES, QUIZ_LENGTHS, type QuestionMode, type ThemeColors } from "@/lib/study/types";
import { useStudy } from "@/components/hearth/study-context";
import { Button, Field, fieldClass } from "@/components/hearth/ui";

const COLOR_FIELDS: { key: keyof ThemeColors; label: string; hint: string }[] = [
  { key: "accent", label: "Accent", hint: "Buttons, highlights & active profile" },
  { key: "cover", label: "Sidebar", hint: "Navigation rail & mobile bar" },
  { key: "paper", label: "Background", hint: "Main page canvas" },
  { key: "sheet", label: "Cards", hint: "Decks, inputs & quiz boxes" },
  { key: "ink", label: "Text", hint: "Headings & body copy" },
];

export function SettingsView() {
  const study = useStudy();
  const [phrase, setPhrase] = useState("");
  const [armed, setArmed] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ state: "idle" });
  const [modalState, setModalState] = useState<{ mode: "available" | "whats-new" | "preview"; update: UpdateInfo } | null>(null);
  const [skippedVer, setSkippedVer] = useState<string | null>(() => getSkippedVersion());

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

  const activeColors = resolveThemeColors(study.settings.themePreset, study.settings.customColors);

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

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted">Settings</p>
        <h1 className="font-serif text-4xl">Local only, built to share.</h1>
        <p className="text-muted">
          Everything lives inside this app on this computer. Export a single deck or a backup file to send it over chat, then merge without wiping your own progress.
        </p>
      </header>

      <section className="flex flex-col gap-4 border-t border-line pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl">Appearance</h2>
            <p className="text-sm text-muted">Pick a ready-made color theme or tweak every swatch yourself.</p>
          </div>
          <Button
            variant="ghost"
            onClick={() =>
              void study.patchSettings({
                themePreset: "hearth",
                customColors: { ...defaultThemeColors },
              })
            }
          >
            Reset colors
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {THEME_PRESETS.map((preset) => {
            const on = study.settings.themePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={on}
                onClick={() => pickPreset(preset.id)}
                className={`flex flex-col gap-3 rounded-2xl border bg-sheet p-4 text-left transition-colors duration-150 ${
                  on ? "border-accent" : "border-line hover:border-accent"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {(["cover", "accent", "paper", "sheet", "ink"] as const).map((key) => (
                    <span
                      key={key}
                      className="size-6 rounded-full border border-line"
                      style={{ backgroundColor: preset.colors[key] }}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <div>
                  <p className="font-medium text-ink">
                    {preset.name}
                    {on ? <span className="ml-2 text-xs text-accent">Active</span> : null}
                  </p>
                  <p className="text-xs text-muted">{preset.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-line bg-sheet p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink">Custom colors</p>
            {study.settings.themePreset === "custom" ? (
              <span className="text-xs text-accent">Custom active</span>
            ) : (
              <span className="text-xs text-muted">Adjust any swatch to customize</span>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
        </div>
      </section>

      <div className="flex flex-col gap-4 border-t border-line pt-6">
        <h2 className="font-serif text-2xl">Profiles</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Profile 1">
            <input
              className={fieldClass}
              value={study.settings.you}
              maxLength={32}
              onChange={(event) => void study.patchSettings({ you: event.target.value })}
            />
          </Field>
          <Field label="Profile 2">
            <input
              className={fieldClass}
              value={study.settings.partner}
              maxLength={32}
              onChange={(event) => void study.patchSettings({ partner: event.target.value })}
            />
          </Field>
        </div>
        <Button variant="ghost" className="self-start" onClick={study.switchProfile}>
          Return to startup page
        </Button>
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-6">
        <p className="text-sm font-medium">Default quiz length</p>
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
        <p className="text-sm text-muted">
          Sets your default round size regardless of how many questions are inside the imported JSON. Larger banks automatically rotate unseen questions first.
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={study.settings.reveal}
        onClick={() => void study.patchSettings({ reveal: !study.settings.reveal })}
        className="flex min-h-11 items-center justify-between gap-4 rounded-2xl border border-line bg-sheet px-4 py-3 text-left"
      >
        <span>
          <span className="block font-medium">Show the answer after each question</span>
          <span className="text-sm text-muted">Off means you only see the score at the end.</span>
        </span>
        <span
          className={`relative h-7 w-12 shrink-0 rounded-full ${study.settings.reveal ? "bg-accent" : "bg-line"}`}
        >
          <span
            className={`absolute top-1 size-5 rounded-full bg-sheet ${study.settings.reveal ? "left-6" : "left-1"}`}
          />
        </span>
      </button>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">Default question types</span>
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
        <span className="text-sm text-muted">
          Choose Mixed, Multiple choice only, True / False only, or Identification only.
        </span>
      </label>

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 className="font-serif text-2xl">Backup &amp; sharing</h2>
        <p className="text-sm text-muted">
          Download a JSON snapshot of your decks and scores. Use <strong>Merge backup</strong> when your partner sends you hers so nothing on your computer gets erased.
        </p>
        <div className="flex flex-wrap gap-2">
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
            Download backup
          </Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-accent bg-sheet px-4 text-sm font-medium text-accent">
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
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-sheet px-4 text-sm font-medium">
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
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 className="font-serif text-2xl">Template for external AI</h2>
        <p className="text-sm text-muted">
          Optional: if you ever want an external AI to turn a PDF into a quiz deck, give it these instructions and drop the returned JSON onto your Desk offline.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              void downloadText("hearth-template.json", TEMPLATE_JSON, "application/json")
                .then((outcome) => {
                  if (outcome === "saved") study.setNotice("Saved hearth-template.json.");
                })
                .catch(() => study.setNotice("Could not save hearth-template.json."));
            }}
          >
            Download JSON template
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              void downloadText("hearth-instructions.txt", TEMPLATE_TXT, "text/plain")
                .then((outcome) => {
                  if (outcome === "saved") study.setNotice("Saved hearth-instructions.txt.");
                })
                .catch(() => study.setNotice("Could not save hearth-instructions.txt."));
            }}
          >
            Download instructions
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl">Updates</h2>
            <p className="text-sm text-muted">
              Hearth v{APP_VERSION}. Studying always works offline — launch checks stay silent if you have no Wi-Fi or skip a version.
            </p>
          </div>
        </div>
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
                  version: "1.0.2",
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
      </section>

      {modalState ? (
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
      ) : null}

      <section className="flex flex-col gap-3 rounded-2xl border border-bad bg-bad-soft p-4">
        <h2 className="font-serif text-2xl text-bad">Factory wipe</h2>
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
    </div>
  );
}

async function extractFileSafe(file: File) {
  return extractString(file.name, await file.text());
}
