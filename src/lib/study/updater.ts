export const APP_VERSION = "1.0.0";

export type UpdateStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "up-to-date" }
  | { state: "available"; version: string; notes: string }
  | { state: "installing"; progress: string }
  | { state: "unavailable"; message: string };

function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

type TauriUpdateHandle = {
  version: string;
  body?: string;
  downloadAndInstall: (onEvent?: (event: { event: string; data?: { contentLength?: number; chunkLength?: number } }) => void) => Promise<void>;
};

let pendingUpdate: TauriUpdateHandle | null = null;

export async function checkForAppUpdate(): Promise<UpdateStatus> {
  if (!isTauriDesktop()) {
    return {
      state: "unavailable",
      message: "In-app updates run inside the Windows .exe build. In a browser, just download the latest release from GitHub.",
    };
  }
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (!update) {
      pendingUpdate = null;
      return { state: "up-to-date" };
    }
    pendingUpdate = update as unknown as TauriUpdateHandle;
    return {
      state: "available",
      version: update.version,
      notes: update.body ?? "",
    };
  } catch {
    return {
      state: "unavailable",
      message: "Could not reach GitHub Releases right now. Hearth still works fully offline — try again when connected.",
    };
  }
}

export async function installPendingUpdate(
  onProgress?: (label: string) => void,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!pendingUpdate) {
    return { ok: false, message: "No update is ready to install." };
  }
  try {
    let downloaded = 0;
    let total = 0;
    await pendingUpdate.downloadAndInstall((event) => {
      if (event.event === "Started" && event.data?.contentLength) {
        total = event.data.contentLength;
        onProgress?.("Downloading update…");
      } else if (event.event === "Progress" && event.data?.chunkLength) {
        downloaded += event.data.chunkLength;
        if (total > 0) {
          const pct = Math.min(100, Math.round((downloaded / total) * 100));
          onProgress?.(`Downloading update… ${pct}%`);
        }
      } else if (event.event === "Finished") {
        onProgress?.("Installing and restarting…");
      }
    });
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Update download failed. You can also grab the latest installer from GitHub Releases.",
    };
  }
}
