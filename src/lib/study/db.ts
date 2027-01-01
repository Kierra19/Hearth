import type { Attempt, Deck, Settings } from "@/lib/study/types";
import { defaultSettings } from "@/lib/study/types";
import { toAttempt, toDeck, toSettings } from "@/lib/study/shape";

const DB_NAME = "hearth";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("This browser cannot store a study bank."));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains("decks")) {
          database.createObjectStore("decks", { keyPath: "id" });
        }
        if (!database.objectStoreNames.contains("attempts")) {
          database.createObjectStore("attempts", { keyPath: "id" });
        }
        if (!database.objectStoreNames.contains("kv")) {
          database.createObjectStore("kv");
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error("Could not open the desk."));
      };
    });
  }
  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Save failed"));
    tx.onabort = () => reject(tx.error ?? new Error("Save aborted"));
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Read failed"));
  });
}

export type DeskSnapshot = {
  decks: Deck[];
  attempts: Attempt[];
  settings: Settings;
};

export async function loadDesk(): Promise<DeskSnapshot> {
  const database = await openDb();
  const tx = database.transaction(["decks", "attempts", "kv"], "readonly");
  const [decksRaw, attemptsRaw, settingsRaw] = await Promise.all([
    request(tx.objectStore("decks").getAll()),
    request(tx.objectStore("attempts").getAll()),
    request(tx.objectStore("kv").get("settings")),
  ]);
  await txDone(tx);
  const decks = (Array.isArray(decksRaw) ? decksRaw : [])
    .map((item) => toDeck(item, "Deck"))
    .filter((deck): deck is Deck => Boolean(deck))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const attempts = (Array.isArray(attemptsRaw) ? attemptsRaw : [])
    .map(toAttempt)
    .filter((attempt): attempt is Attempt => Boolean(attempt))
    .sort((a, b) => b.finishedAt - a.finishedAt)
    .slice(0, 400);
  return { decks, attempts, settings: toSettings(settingsRaw) };
}

export async function saveDeck(deck: Deck): Promise<void> {
  const database = await openDb();
  const tx = database.transaction("decks", "readwrite");
  tx.objectStore("decks").put(deck);
  await txDone(tx);
}

export async function removeDeck(id: string): Promise<void> {
  const database = await openDb();
  const tx = database.transaction("decks", "readwrite");
  tx.objectStore("decks").delete(id);
  await txDone(tx);
}

export async function saveAttempt(attempt: Attempt): Promise<void> {
  const database = await openDb();
  const tx = database.transaction("attempts", "readwrite");
  tx.objectStore("attempts").put(attempt);
  await txDone(tx);
}

export async function saveSettings(settings: Settings): Promise<void> {
  const database = await openDb();
  const tx = database.transaction("kv", "readwrite");
  tx.objectStore("kv").put(settings, "settings");
  await txDone(tx);
}

export async function replaceDesk(snapshot: DeskSnapshot): Promise<void> {
  const database = await openDb();
  const tx = database.transaction(["decks", "attempts", "kv"], "readwrite");
  tx.objectStore("decks").clear();
  tx.objectStore("attempts").clear();
  for (const deck of snapshot.decks) tx.objectStore("decks").put(deck);
  for (const attempt of snapshot.attempts.slice(0, 400)) tx.objectStore("attempts").put(attempt);
  tx.objectStore("kv").put(snapshot.settings, "settings");
  await txDone(tx);
}

/**
 * Non-destructively merges incoming decks and attempts (e.g. sent by your partner)
 * into the existing local IndexedDB database without wiping local progress.
 */
export async function mergeDesk(
  current: DeskSnapshot,
  incoming: Pick<DeskSnapshot, "decks" | "attempts">,
): Promise<DeskSnapshot> {
  const deckMap = new Map<string, Deck>();
  for (const deck of current.decks) deckMap.set(deck.id, deck);
  for (const deck of incoming.decks) {
    const existing = deckMap.get(deck.id);
    if (!existing || deck.updatedAt >= existing.updatedAt) {
      deckMap.set(deck.id, deck);
    }
  }
  const attemptMap = new Map<string, Attempt>();
  for (const attempt of current.attempts) attemptMap.set(attempt.id, attempt);
  for (const attempt of incoming.attempts) {
    if (!attemptMap.has(attempt.id)) attemptMap.set(attempt.id, attempt);
  }
  const decks = [...deckMap.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  const attempts = [...attemptMap.values()].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 400);
  const merged: DeskSnapshot = { decks, attempts, settings: current.settings };
  const database = await openDb();
  const tx = database.transaction(["decks", "attempts"], "readwrite");
  for (const deck of decks) tx.objectStore("decks").put(deck);
  for (const attempt of attempts) tx.objectStore("attempts").put(attempt);
  await txDone(tx);
  return merged;
}

export async function wipeDesk(): Promise<void> {
  if (dbPromise) {
    try {
      const database = await dbPromise;
      database.close();
    } catch {
      /* already closed */
    }
    dbPromise = null;
  }
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("Could not wipe the desk."));
    req.onblocked = () => reject(new Error("Wipe is blocked. Reload the desk and try again."));
  });
}

export { defaultSettings };
