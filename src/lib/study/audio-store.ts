/**
 * Stores custom uploaded audio blobs in a dedicated IndexedDB database
 * (completely bypassing Chromium's 5–10 MB localStorage limit).
 *
 * Enforces two separate 15 MB pools:
 *  - ambient: 15 MB total
 *  - sfx:     15 MB total (correct / wrong / done)
 */

export type AudioPool = "ambient" | "sfx";

export type StoredAudioMeta = {
  id: string;
  pool: AudioPool;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
};

type StoredAudioRecord = StoredAudioMeta & {
  blob: Blob;
};

export const AUDIO_POOL_LIMIT_BYTES = 15 * 1024 * 1024; // 15 MB per pool
export const MAX_TOTAL_STORAGE_BYTES = 300 * 1024 * 1024; // 300 MB app ceiling

const DB_NAME = "hearth-audio";
const DB_VERSION = 1;
const STORE_NAME = "clips";

let dbPromise: Promise<IDBDatabase> | null = null;

function openAudioDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available."));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error("Could not open audio storage."));
      };
    });
  }
  return dbPromise;
}

function reqPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Audio storage operation failed."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Audio transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("Audio transaction aborted."));
  });
}

export async function listAudioClips(pool?: AudioPool): Promise<StoredAudioMeta[]> {
  try {
    const db = await openAudioDb();
    const tx = db.transaction(STORE_NAME, "readonly");
    const all = await reqPromise(tx.objectStore(STORE_NAME).getAll());
    await txDone(tx);
    const items = (Array.isArray(all) ? all : []) as StoredAudioRecord[];
    return items
      .filter((item) => (!pool ? true : item.pool === pool))
      .map(({ id, pool: p, name, mimeType, size, createdAt }) => ({
        id,
        pool: p,
        name,
        mimeType,
        size,
        createdAt,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function getPoolUsageBytes(pool: AudioPool): Promise<number> {
  const clips = await listAudioClips(pool);
  return clips.reduce((sum, item) => sum + item.size, 0);
}

export async function saveAudioClip(
  pool: AudioPool,
  file: File,
  customId?: string,
): Promise<{ ok: true; meta: StoredAudioMeta } | { ok: false; error: string }> {
  const allowed = /^audio\/(mpeg|mp3|wav|x-wav|ogg|webm|mp4)$/i.test(file.type) ||
    /\.(mp3|wav|ogg|m4a|webm)$/i.test(file.name);
  if (!allowed) {
    return { ok: false, error: "Unsupported audio format. Use .mp3, .wav, .ogg, or .m4a." };
  }
  const currentUsed = await getPoolUsageBytes(pool);
  const existing = customId ? (await listAudioClips(pool)).find((c) => c.id === customId) : undefined;
  const projected = currentUsed - (existing?.size ?? 0) + file.size;
  if (projected > AUDIO_POOL_LIMIT_BYTES) {
    const limitMb = Math.round(AUDIO_POOL_LIMIT_BYTES / (1024 * 1024));
    const usedMb = (currentUsed / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `Exceeds the ${limitMb} MB ${pool === "ambient" ? "ambient" : "sound effects"} pool (currently ${usedMb} MB used). Remove a clip first.`,
    };
  }
  const id = customId ?? `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const record: StoredAudioRecord = {
    id,
    pool,
    name: file.name.slice(0, 80),
    mimeType: file.type || "audio/mpeg",
    size: file.size,
    createdAt: Date.now(),
    blob: file,
  };
  const db = await openAudioDb();
  const tx = db.transaction(STORE_NAME, "readwrite");
  tx.objectStore(STORE_NAME).put(record);
  await txDone(tx);
  const { blob: _blob, ...meta } = record;
  return { ok: true, meta };
}

export async function getAudioObjectUrl(id: string): Promise<string | null> {
  try {
    const db = await openAudioDb();
    const tx = db.transaction(STORE_NAME, "readonly");
    const rec = (await reqPromise(tx.objectStore(STORE_NAME).get(id))) as StoredAudioRecord | undefined;
    await txDone(tx);
    if (!rec?.blob) return null;
    return URL.createObjectURL(rec.blob);
  } catch {
    return null;
  }
}

export async function deleteAudioClip(id: string): Promise<void> {
  try {
    const db = await openAudioDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    await txDone(tx);
  } catch {
    // Ignore deletion errors cleanly.
  }
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
