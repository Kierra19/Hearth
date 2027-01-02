export const APP_VERSION = "1.1.1";
export const APP_RELEASE_DATE = "2027-01-03";

const SKIPPED_VERSION_KEY = "hearth:skipped-update-version";
const UPDATE_LOG_KEY = "hearth:update-log";
const MAX_LOG_ENTRIES = 200;
const MAX_LOG_BYTES = 3_000_000; // 3 MB cap, prunes oldest 1–2 entries only when exceeded.

export type ChangelogSections = {
  added: string[];
  changed: string[];
  fixed: string[];
  other: string[];
};

export type UpdateLogEntry = {
  version: string;
  date: string; // YYYY-MM-DD
  notes: string;
};

export type UpdateInfo = {
  version: string;
  date: string;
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
- First-run interactive Onboarding Tour prompt (*Take the quick tour* / *Skip for now*) with a locked spotlight overlay and **5-click early exit** on the dimmed background
- Per-feature **\`?\` tutorial buttons** paired with opt-in Settings toggles (plus **Replay quick tour** inside Settings → Accessibility)
- **Confidence Rating** toggle (\`Sure / Guessed\` pills beside Check/Submit + *Lucky guesses* count and **Retry lucky guesses** button on round end)
- **Strike-Through / Eliminate Choices** toggle (right-click or tap the \`X\` beside MCQ options to cross out distractors)
- **Typo-Tolerant Identification Grading** toggle (optional Levenshtein tolerance for 1–2 letter typos on longer typed answers)
- **Inline Question Note / Personal Hint** (\`+ Note\` on the Quiz Reveal card & inside Reader's Question bank, plus optional **Show personal hints** toggle in quizzes)
- **Multi-Folder Quiz Mixing** (checkboxes inside Quiz setup's searchable Topic/Folder dropdown to build cumulative exams across multiple lessons)
- **Time Attack Mode** in Quiz setup (60-minute overall cap + selectable **10 / 15 / 20 / 30s** per-question shot clock)
- **Smart "Weak Spots" Quick-Launch** button on the Desk to drill lowest-accuracy topics in one click
- **Combo / Fever Effects** toggle (escalating synth chime pitch and subtle warm border glow at 5, 10, and 15 correct streaks)
- **Ambient Focus Audio** (zero-byte built-in Web Audio rain, brown noise, and cozy crackle) plus dedicated **IndexedDB audio pools** (**15 MB ambient** / **15 MB SFX**, completely bypassing Chromium's \`localStorage\` limit)
- **Reading Progress %** bars on Folder and Deck cards
- **Inline Text Highlighter & Quick Margin Notes** in Reader (color-coded \`amber / sage / rose\` excerpts with optional notes)
- **Printable "Cheat Sheet" / Cram Sheet Export** (compact 2-column HTML export of \`Remember\` callouts and key points for any deck or folder)
- **Folder Rename, Color Tag & Emoji/Icon Picker** inline on active Desk folder pills
- **Keyboard Navigation inside Reader** toggle (\`J / K\` jump sections, \`M\` mark done, \`/\` focus search)
- **Drag-and-Drop Decks onto Folder Pills** and **Bulk Move / Bulk Delete** select mode on the Desk
- **Monthly Auto-Backup Reminder** banner on the Desk with one-click backup export
- **Compact Mini-Window Mode** toggle for focused side-by-side studying beside PDF notes
- **Round-End Shareable Summary Card** download (local SVG scorecard with score, accuracy, time, best streak, and lucky guesses)

### Changed
- Version bumped to v1.1.1
- All new optional tools live neatly behind Settings toggles so the core UI stays calm and uncluttered
- Kept total app & audio storage strictly bounded (15 MB ambient + 15 MB SFX IndexedDB pools, well under the 300 MB ceiling)

### Fixed
- Preserved full \`v1.1.0\`–\`v1.0.0\` data compatibility (\`DB_VERSION\` unchanged, safe defaults for all new Settings fields)`;

export const V1_1_0_RELEASE_NOTES = `### Added
- Folder-first Reading view: Read now opens on a Folders overview showing your folders and deck counts — pick a folder to browse its topics, then open a topic to read
- Add-to-Folder popup modal whenever you add, import, create, or merge a deck/topic — quickly assign it to an existing folder or create a new folder inline
- Searchable Topic & Folder dropdown in Quiz setup replacing horizontal topic chips — type to live-filter folders and topics (up to 5 matches shown, plus an expandable \`...\` "Show more" row for additional matches)
- Nested AI Instruction & Template download configurator in Settings with 4 primary choices (Full, MCQ, True / False, Identification) and exact ratio presets so downloaded JSON templates and instructions match your chosen split
- Repo-level \`RELEASE_NOTES.md\` wired directly into the GitHub Release workflow so releases automatically display full curated notes without manual pasting

### Changed
- Removed the Due system completely (due queues, due counts, due badges, and "Most due" sort) across Startup, Desk, Reader, Quiz, and Scores for a simpler study & quiz experience
- Replaced the Quiz "Due" pool with a clean "Missed" pool alongside Whole set and Flagged
- Bumped Update Log cache limit from 2 MB to 3 MB while continuing to prune the oldest entries only when over the cap
- Desk summary strip now tracks Decks, Folders, Questions, and Last score
- Version bumped to v1.1.0

### Fixed
- Fixed \`isPlaceholderReleaseNotes()\` so standalone GitHub auto-generated \`**Full Changelog**: https://...\` lines without \`### Added\` / \`### Changed\` / \`### Fixed\` headings are treated as placeholders and auto-heal from built-in notes (fixes cached \`v1.0.9\` and \`v1.0.10\` entries)`;

export const V1_0_10_RELEASE_NOTES = `### Added
- Dynamic remappable keybinds in Settings → Keyboard Shortcuts (click any key pill to rebind, duplicate-key warnings, plus Reset to defaults)
- New Settings → Sound & Audio menu with 5 built-in synth sound packs (Chime, Marimba, Soft Pop, Crisp Tick, Retro 8-bit), volume slider, flashcard flip cue toggle, and live Test buttons
- Custom audio uploads (.mp3, .wav, .ogg up to 2 MB each, stored offline) for Correct, Wrong, and Round complete sounds
- Undo last rating (Z) and Reverse card toggle (Q → A / A → Q) in Flashcards with deck › topic breadcrumbs

### Changed
- Single-pass O(Decks + Attempts) analytics aggregation in Scores (eliminates nested deck × attempt scanning)
- Memoized folder counts, latest-attempt lookup, and due totals in Desk (eliminates duplicate due scans & per-render filters)
- Memoized per-profile due counts on Startup so typing a new profile name stays instant
- Guarded paused-quiz persistence in Quiz to skip duplicate localStorage JSON writes
- Skips redundant Update Log writes to localStorage when entries are unchanged
- Route-level code splitting (React.lazy + Suspense) for Reader, Quiz, Scores, Settings, and CommandPalette — faster startup & leaner idle WebView2 RAM
- Switched Rust release opt-level to "z" for a leaner Windows binary
- Split Vite production bundle into cached React and Icons vendor chunks with sourcemaps disabled
- Reused a single TextEncoder inside Storage & Diagnostics
- Quiz, Flashcards, Quick Jump, and Fullscreen now read live from your customized keybinds
- Version bumped to v1.0.10

### Fixed
- Memoized active deck & profile lookups in StudyContext to avoid unnecessary per-render scans`;

export const V1_0_9_RELEASE_NOTES = `### Added
- True Dark Mode toggle that keeps your active colorway's accent and sidebar tint (mono, Hearth, Flamescion, Dottore, Matcha, or custom)
- Expanded Settings hub with 3 new categories: Keyboard Shortcuts, Storage & Diagnostics, and Accessibility & Reading
- Live local storage meter (Decks, Attempts, Avatars/Logo, Update log) plus quick cleanup tools (clear flags, read checkmarks, unfinished quiz, or attempts older than 90 days)
- Expanded Quiz & Studying settings: Default Exam timer, Auto-advance after right answers, Show/Hide topic hints, and Quiz hotkeys toggle
- Accessibility controls: Reduce motion override, High-contrast borders, and Reader width (Focused / Wide)
- Export Scores as CSV right inside Backup & Sharing

### Changed
- Version bumped to v1.0.9
- Sidebar Sun/Moon button and Ctrl+K Quick Jump now toggle Dark Mode without overriding your chosen colorway

### Fixed
- Update Log no longer lets generic GitHub Actions placeholder text overwrite real release notes — auto-heals cached v1.0.5–v1.0.8 entries on launch`;

export const V1_0_8_RELEASE_NOTES = `### Added
- Ctrl+K Quick Jump command palette to leap to any deck, view, theme toggle, or profile from the keyboard
- One-click Light / Dark (Mono ↔ Midnight) toggle right in the sidebar
- Per-profile theme and font memory — switching profiles restores each person’s saved look automatically
- Typography & density controls in Settings (Text size, Corner style, Daily goal, and optional Web Audio sound cues)
- Inline SVG score trend chart, daily study streak counter, and daily goal bar in Scores
- Optional Exam timer in Quiz setup (10, 20, 30, or 60 minutes) with auto-submit when time runs out

### Changed
- Version bumped to v1.0.8

### Fixed
- Update Log no longer lets generic GitHub Actions placeholder text overwrite real release notes (auto-heals cached v1.0.5–v1.0.7 entries on launch)
- Zero extra audio or chart dependencies added — stays lightweight and 100% offline`;

export const V1_0_7_RELEASE_NOTES = `### Added
- Reader search bar to filter reviewer sections and Question bank items by keyword or topic
- Scroll-spy active heading highlight and section "Mark done" checkmarks in the sticky Contents rail
- In-app deck and question editor inside the Reader (edit title/subject, edit or delete questions, or add new questions manually)
- Flashcard study mode reusing your deck questions (Space to flip, 1 = Again, 2 = Got it)
- Merge decks tool on the Desk to combine 2+ decks into one deduplicated master deck

### Changed
- Version bumped to v1.0.7

### Fixed
- Keeps reviewer progress checkmarks local and separate from exported deck JSONs`;

export const V1_0_6_RELEASE_NOTES = `### Added
- Flag / bookmark questions during a quiz (F key or Flag button) and on results, plus a Flagged only pool filter
- Topic filter chips in Quiz setup so you can drill a single topic without running the whole deck
- Click any row in Scores → Topics slipping to jump straight into a targeted quiz for that topic
- Click any entry in Scores → Recent rounds to expand a full answer-by-answer review
- Search bar and sort dropdown (Recent, Name A–Z, Most due, Most questions) on the Desk
- 5-second Undo toast when removing a deck instead of instant permanent deletion
- Subtle live streak badge when you hit 3+ correct answers in a row

### Changed
- Version bumped to v1.0.6

### Fixed
- Clearer keyboard hints inside active quizzes (1–4 pick, Enter checks, F flags)`;

export const V1_0_5_RELEASE_NOTES = `### Added
- Clean, logo-aware startup animation (~1.3s, click to skip) that automatically adapts to your custom app logo, theme, and font — toggleable in Settings → Layout & Navigation

### Changed
- Window now opens centered on screen automatically
- Smaller Windows binary & faster builds: added Rust release LTO/strip/size optimization, removed unused updater/process plugins, and switched to desktop-only rlib crate-type
- Memoized due-count and score calculations on Desk and Scores for snappier rendering
- Version bumped to v1.0.5

### Fixed
- Larger, reliable top drag strip works on both the Startup screen and every app view (double-click to maximize/restore)`;

export const V1_0_4_RELEASE_NOTES = `### Added
- Silent in-app auto-updater on Windows: downloads, installs silently (/S) with no wizard pop-up, cleans up the temp installer, and reopens Hearth automatically

### Changed
- Version bumped to v1.0.4

### Fixed
- Skips manual setup clicks during future updates while keeping saved decks, profiles, and settings intact`;

export const V1_0_3_RELEASE_NOTES = `### Added
- Offline font pairing selector (System Segoe UI, Editorial, Clean Sans, Classic Serif, Monospace, and optional Rounded)
- Auto-hiding hover-reveal sidebar on desktop with a quick Pin toggle
- Android-style categorized Settings hub with live search and clean drill-down screens
- Dynamic user-created profiles with local avatar photos (no more preset names)
- Changeable in-app logo in Settings → Appearance & Fonts (sidebar, header, and startup screen)
- Frameless borderless window with Minimize, Maximize, Fullscreen (F11), and Close controls moved into the sidebar
- Wider responsive layouts across Desk (stats strip + 3-col grid), Read (sticky Contents rail), Quiz (2-col setup), Scores (dashboard), and Settings (2-col hub)

### Changed
- Default colorway switched to crisp Black & White (Monochrome); all previous presets remain in Appearance
- Default font switched to native Windows System (Segoe UI) for a clean, distraction-free look
- Version bumped to v1.0.3

### Fixed
- GitHub Releases update check trusts Windows OS certificates via rustls-tls-native-roots, uses a 15s timeout, and shows exact error details if offline`;

export const V1_0_1_RELEASE_NOTES = `### Added
- Optional "Include identification questions" toggle in Quiz setup and Settings (off by default for MCQ + True/False focus)
- Update log organized by date and version with automatic cleanup of the oldest 1–2 logs if storage grows

### Changed
- External AI template and instructions now cover full reviewer/quiz craft and leave identification questions opt-in
- Randomized MCQ example choice placement in the JSON template

### Fixed
- Shuffled MCQ answer choices on every quiz round and Retry missed round (keeping positional choices like "All of the above" intact)`;

export const V1_0_0_RELEASE_NOTES = `### Added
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

export const BUILTIN_UPDATE_LOG: UpdateLogEntry[] = [
  { version: "1.1.1", date: "2027-01-03", notes: CURRENT_RELEASE_NOTES },
  { version: "1.1.0", date: "2027-01-03", notes: V1_1_0_RELEASE_NOTES },
  { version: "1.0.10", date: "2027-01-02", notes: V1_0_10_RELEASE_NOTES },
  { version: "1.0.9", date: "2027-01-02", notes: V1_0_9_RELEASE_NOTES },
  { version: "1.0.8", date: "2027-01-02", notes: V1_0_8_RELEASE_NOTES },
  { version: "1.0.7", date: "2027-01-02", notes: V1_0_7_RELEASE_NOTES },
  { version: "1.0.6", date: "2027-01-02", notes: V1_0_6_RELEASE_NOTES },
  { version: "1.0.5", date: "2027-01-02", notes: V1_0_5_RELEASE_NOTES },
  { version: "1.0.4", date: "2027-01-02", notes: V1_0_4_RELEASE_NOTES },
  { version: "1.0.3", date: "2027-01-01", notes: V1_0_3_RELEASE_NOTES },
  { version: "1.0.1", date: "2027-01-01", notes: V1_0_1_RELEASE_NOTES },
  { version: "1.0.0", date: "2027-01-01", notes: V1_0_0_RELEASE_NOTES },
];

export const PREVIEW_UPDATE_NOTES = `### Added
- Direct GitHub Releases check on launch with Skip this version, Later, and Update now
- Date-then-version update log with automatic pruning of the oldest entries when needed

### Changed
- Hearth still runs 100% offline; update checks fail silently if you have no Wi-Fi

### Fixed
- Skipped versions stay tucked away until a newer version arrives or you check in Settings`;

function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function normalizeDate(raw?: string | null): string {
  if (!raw) return APP_RELEASE_DATE;
  const match = raw.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : APP_RELEASE_DATE;
}

function compareSemverDesc(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function isPlaceholderReleaseNotes(notes: string): boolean {
  const trimmed = notes.trim();
  if (!trimmed) return true;
  const hasCuratedHeading = /^###\s+(added|changed|fixed)/im.test(trimmed);
  if (/download the windows installer.*below to install or update hearth/i.test(trimmed)) return true;
  if (/^##\s+what's changed/i.test(trimmed) && !hasCuratedHeading) return true;
  // Treat standalone GitHub auto-generated "**Full Changelog**: https://..." lines as placeholders.
  if (!hasCuratedHeading && /\*{0,2}full\s+changelog\*{0,2}:\s*https?:\/\//i.test(trimmed)) return true;
  return false;
}

function builtinNotesFor(version: string): string | null {
  const norm = version.trim().replace(/^[vV]/, "");
  const hit = BUILTIN_UPDATE_LOG.find(
    (entry) => entry.version.trim().replace(/^[vV]/, "") === norm,
  );
  return hit ? hit.notes : null;
}

function sortAndPruneLog(entries: UpdateLogEntry[]): UpdateLogEntry[] {
  const deduped = new Map<string, UpdateLogEntry>();
  for (const entry of entries) {
    if (!entry.version) continue;
    const version = entry.version.trim().replace(/^[vV]/, "");
    const existing = deduped.get(version);
    const incomingIsPlaceholder = isPlaceholderReleaseNotes(entry.notes);
    const existingIsPlaceholder = existing ? isPlaceholderReleaseNotes(existing.notes) : true;
    // Never let a generic GitHub Actions placeholder overwrite real release notes.
    if (existing && !existingIsPlaceholder && incomingIsPlaceholder) {
      continue;
    }
    const notes = incomingIsPlaceholder
      ? (builtinNotesFor(version) ?? entry.notes)
      : entry.notes;
    deduped.set(version, {
      version,
      date: normalizeDate(entry.date),
      notes,
    });
  }

  const sorted = [...deduped.values()].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return compareSemverDesc(a.version, b.version);
  });

  // Drop the oldest 1–2 logs whenever count or serialized byte size exceeds budget.
  let trimmed = sorted.slice(0, MAX_LOG_ENTRIES);
  while (trimmed.length > 1 && JSON.stringify(trimmed).length > MAX_LOG_BYTES) {
    trimmed = trimmed.slice(0, Math.max(1, trimmed.length - (trimmed.length > 3 ? 2 : 1)));
  }
  return trimmed;
}

export function getUpdateLog(): UpdateLogEntry[] {
  try {
    const raw = window.localStorage.getItem(UPDATE_LOG_KEY);
    if (!raw) {
      const seeded = sortAndPruneLog(BUILTIN_UPDATE_LOG);
      window.localStorage.setItem(UPDATE_LOG_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return sortAndPruneLog(BUILTIN_UPDATE_LOG);
    const merged = sortAndPruneLog([...BUILTIN_UPDATE_LOG, ...(parsed as UpdateLogEntry[])]);
    const serialized = JSON.stringify(merged);
    if (serialized !== raw) {
      window.localStorage.setItem(UPDATE_LOG_KEY, serialized);
    }
    return merged;
  } catch {
    return sortAndPruneLog(BUILTIN_UPDATE_LOG);
  }
}

export function recordUpdateLogEntry(entry: UpdateLogEntry): UpdateLogEntry[] {
  const existing = getUpdateLog();
  const next = sortAndPruneLog([entry, ...existing]);
  try {
    window.localStorage.setItem(UPDATE_LOG_KEY, JSON.stringify(next));
  } catch {
    // If quota is tight, drop the 2 oldest entries and retry once.
    const smaller = next.slice(0, Math.max(1, next.length - 2));
    try {
      window.localStorage.setItem(UPDATE_LOG_KEY, JSON.stringify(smaller));
      return smaller;
    } catch {
      return smaller;
    }
  }
  return next;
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
  publishedAt?: string | null;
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
    if (!release) {
      pendingRelease = null;
      return { state: "up-to-date" };
    }

    const date = normalizeDate(release.publishedAt);
    const effectiveNotes = isPlaceholderReleaseNotes(release.notes)
      ? (builtinNotesFor(release.version) ?? release.notes)
      : release.notes;
    recordUpdateLogEntry({
      version: release.version,
      date,
      notes: effectiveNotes,
    });

    if (!isNewerVersion(release.version, APP_VERSION)) {
      pendingRelease = null;
      return { state: "up-to-date" };
    }

    const skipped = getSkippedVersion() === release.version;
    const update: UpdateInfo = {
      version: release.version,
      date,
      notes: effectiveNotes,
      sections: parseReleaseNotes(effectiveNotes),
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
  } catch (err) {
    const detail = err instanceof Error ? err.message : typeof err === "string" ? err : "";
    return {
      state: "unavailable",
      message: detail
        ? `${detail} Hearth still works fully offline.`
        : "Could not reach GitHub Releases right now. Hearth still works fully offline — try again when connected.",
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
        message: `Installing ${target.assetName} silently — Hearth will close and reopen automatically.`,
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
  } catch (err) {
    const detail = err instanceof Error ? err.message : typeof err === "string" ? err : "";
    return {
      ok: false,
      message: detail
        ? `${detail} You can also grab the latest installer directly from GitHub Releases.`
        : "Download failed. You can also grab the latest installer directly from GitHub Releases.",
    };
  }
}
