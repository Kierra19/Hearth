export const APP_VERSION = "1.0.0";

const SKIPPED_VERSION_KEY = "hearth:skipped-update-version";

export type ChangelogSections = {
  added: string[];
  changed: string[];
  fixed: string[];
  other: string[];
};

export type UpdateInfo = {
  version: string;
  notes: string;
  sections: ChangelogSections;
  releaseUrl?: string;
  downloadUrl?: string | null;
  assetName?: string | null;
  skipped?: boolean;
};

export type UpdateStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "up-to-date" }
  | { state: "available"; update: UpdateInfo }
  | { state: "installing"; progress: string; update: UpdateInfo }
  | { state: "unavailable"; message: string };

export const CURRENT_RELEASE_NOTES = `### Added
- Startup profile picker for Drei and Nikki with seat-isolated Due queues and Topics slipping
- Appearance presets (Hearth, HoF · Flamescion, Dottore, Matcha, Midnight) plus live custom color pickers
- 100% offline note-to-deck compiler for .txt, .md, .html, .csv, and pasted notes
- Single-deck JSON sharing and non-destructive Merge backup
- Native Windows Save As dialogs for exports, backups, and templates
- Optional data cleanup prompt when uninstalling on Windows (default No; safe on upgrades)
- Direct GitHub Releases update scanner with Wing-It-style Added, Changed, and Fixed notes plus Skip version

### Changed
- Quiz length options expanded to 10, 20, 50, 100, 150, or All
- Save exports now show a confirmation notice after saving

### Fixed
- Improved short-answer grading for chemical/unit tokens (pH, O2, Na) and word boundaries
- Duplicate-safe quiz choice keys and Enter key submission on MCQ/TF
- XSS-safe HTML reviewer exports`;

export const PREVIEW_UPDATE_NOTES = `### Added
- Direct GitHub Releases check on launch with Skip this version, Later, and Update now
- Categorized changelog list showing Added, Changed, and Fixed items for each release

### Changed
- Hearth still runs 100% offline; update checks fail silently if you have no Wi-Fi

### Fixed
- Skipped versions stay tucked away until a newer version arrives or you check in Settings`;

function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function getSkippedVersion(): string | null {
  try {
    return window.localStorage.getItem(SKIPPED_VERSION_KEY);
  } catch {
    return null;
  }
}

export function skipVersion(version: string): void {
  try {
    window.localStorage.setItem(SKIPPED_VERSION_KEY, version);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function clearSkippedVersion(): void {
  try {
    window.localStorage.removeItem(SKIPPED_VERSION_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function parseSemver(version: string): number[] {
  return version
    .trim()
    .replace(/^[vV]/, "")
    .split("-")[0]
    .split(".")
    .map((part) => {
      const n = Number.parseInt(part, 10);
      return Number.isFinite(n) ? n : 0;
    });
}

export function isNewerVersion(remote: string, current: string): boolean {
  const a = parseSemver(remote);
  const b = parseSemver(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

function cleanBullet(line: string): string {
  return line
    .replace(/^[-*•+]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^\*\*(.+?)\*\*:\s*/, "$1: ")
    .trim();
}

export function parseReleaseNotes(raw: string): ChangelogSections {
  const sections: ChangelogSections = {
    added: [],
    changed: [],
    fixed: [],
    other: [],
  };
  let bucket: keyof ChangelogSections = "other";

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(
      /^(?:#{1,4}\s*|\*\*)?(added|new|features?|changed|updated|improved|fixed|bug\s*fixes?|fixes)\b(?:\*\*)?:?\s*$/i,
    );
    if (headingMatch) {
      const key = headingMatch[1].toLowerCase();
      if (key === "added" || key === "new" || key.startsWith("feature")) {
        bucket = "added";
      } else if (key === "changed" || key === "updated" || key === "improved") {
        bucket = "changed";
      } else if (key === "fixed" || key.startsWith("bug") || key === "fixes") {
        bucket = "fixed";
      }
      continue;
    }

    const cleaned = cleanBullet(line);
    if (!cleaned) continue;
    const inlineMatch = cleaned.match(
      /^(added|new|changed|updated|improved|fixed|fix)\s*[:–—-]\s+(.+)$/i,
    );
    if (inlineMatch) {
      const key = inlineMatch[1].toLowerCase();
      const text = inlineMatch[2].trim();
      if (key === "added" || key === "new") {
        sections.added.push(text);
      } else if (key === "changed" || key === "updated" || key === "improved") {
        sections.changed.push(text);
      } else {
        sections.fixed.push(text);
      }
      continue;
    }

    sections[bucket].push(cleaned);
  }

  return sections;
}

type RawGitHubReleaseInfo = {
  version: string;
  notes: string;
  releaseUrl: string;
  downloadUrl: string | null;
  assetName: string | null;
};

let pendingRelease: UpdateInfo | null = null;

export async function checkForAppUpdate(options?: {
  respectSkipped?: boolean;
}): Promise<UpdateStatus> {
  if (!isTauriDesktop()) {
    return {
      state: "unavailable",
      message:
        "In-app updates run inside the Windows .exe build. In a browser, just download the latest release from GitHub.",
    };
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const release = await invoke<RawGitHubReleaseInfo | null>("check_github_release");
    if (!release || !isNewerVersion(release.version, APP_VERSION)) {
      pendingRelease = null;
      return { state: "up-to-date" };
    }

    const skipped = getSkippedVersion() === release.version;
    const update: UpdateInfo = {
      version: release.version,
      notes: release.notes,
      sections: parseReleaseNotes(release.notes),
      releaseUrl: release.releaseUrl,
      downloadUrl: release.downloadUrl,
      assetName: release.assetName,
      skipped,
    };
    pendingRelease = update;

    if (options?.respectSkipped && skipped) {
      return { state: "up-to-date" };
    }

    return {
      state: "available",
      update,
    };
  } catch {
    return {
      state: "unavailable",
      message:
        "Could not reach GitHub Releases right now. Hearth still works fully offline — try again when connected.",
    };
  }
}

export async function installPendingUpdate(
  onProgress?: (label: string) => void,
  override?: UpdateInfo,
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const target = override ?? pendingRelease;
  if (!target) {
    return { ok: false, message: "No update is ready to install." };
  }

  try {
    const { invoke } = await import("@tauri-apps/api/core");
    if (target.downloadUrl && target.assetName) {
      onProgress?.(`Downloading ${target.assetName} from GitHub…`);
      await invoke<string>("download_and_launch_update", {
        downloadUrl: target.downloadUrl,
        assetName: target.assetName,
      });
      clearSkippedVersion();
      return {
        ok: true,
        message: `Launched ${target.assetName}. Close Hearth if the installer asks while updating.`,
      };
    }

    if (target.releaseUrl) {
      onProgress?.("Opening GitHub Release page…");
      await invoke("open_release_page", { url: target.releaseUrl });
      return {
        ok: true,
        message: `Opened Hearth v${target.version} on GitHub Releases.`,
      };
    }

    return {
      ok: false,
      message: "No installer file was attached to that GitHub Release yet.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Download failed. You can also grab the latest installer directly from GitHub Releases.",
    };
  }
}
