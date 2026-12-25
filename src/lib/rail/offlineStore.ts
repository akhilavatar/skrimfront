/**
 * Skrim Rail round 15 — what this phone keeps for when there's no signal:
 * the timetables (and route lines) of the last 30 trains opened, and places
 * from "I'm on this train" that haven't reached the server yet. Kept in the
 * browser's own storage (IndexedDB) on this phone only; nothing here is sent
 * anywhere except the queued places, to SkrimChat's server, for that journey.
 */
import type { PointOut, RailRoute, StopRow, TrainSummary } from '../railApi';

export interface SavedTrain { number: string; train: TrainSummary; stops: StopRow[]; route: RailRoute | null; savedAt: number }

const DB = 'skrim-rail';
const VERSION = 1;
const MAX_TRAINS = 30;
let dbp: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      const req = indexedDB.open(DB, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('trains')) db.createObjectStore('trains', { keyPath: 'number' });
        if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then((db) => new Promise<T | undefined>((resolve) => {
    if (!db) { resolve(undefined); return; }
    try {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => resolve(undefined);
      tx.onabort = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  }));
}

/** Keep a train's timetable (and route, when given); the oldest beyond 30 are dropped. */
export async function saveTrain(t: { train: TrainSummary; stops: StopRow[] }, route?: RailRoute | null): Promise<void> {
  const number = t.train.number;
  const old = await getSavedTrain(number);
  const row: SavedTrain = { number, train: t.train, stops: t.stops, route: route !== undefined ? route : old?.route ?? null, savedAt: Date.now() };
  await run('trains', 'readwrite', (s) => s.put(row));
  const all = await listSavedTrains();
  for (const extra of all.slice(MAX_TRAINS)) await run('trains', 'readwrite', (s) => s.delete(extra.number));
}

export async function saveRoute(number: string, route: RailRoute | null): Promise<void> {
  const old = await getSavedTrain(number);
  if (!old) return;
  await run('trains', 'readwrite', (s) => s.put({ ...old, route }));
}

export async function getSavedTrain(number: string): Promise<SavedTrain | null> {
  return (await run<SavedTrain>('trains', 'readonly', (s) => s.get(number.toUpperCase()))) ?? null;
}

/** Newest first. */
export async function listSavedTrains(): Promise<SavedTrain[]> {
  const all = (await run<SavedTrain[]>('trains', 'readonly', (s) => s.getAll())) ?? [];
  return all.sort((a, b) => b.savedAt - a.savedAt);
}

export async function clearSavedTrains(): Promise<void> {
  await run('trains', 'readwrite', (s) => s.clear());
}

// ---- places waiting to be sent ----
export async function saveQueue(journeyId: string, points: PointOut[]): Promise<void> {
  await run('queue', 'readwrite', (s) => (points.length ? s.put(points, journeyId) : s.delete(journeyId)));
}
export async function loadQueue(journeyId: string): Promise<PointOut[]> {
  return (await run<PointOut[]>('queue', 'readonly', (s) => s.get(journeyId))) ?? [];
}
export async function dropAllQueues(): Promise<void> {
  await run('queue', 'readwrite', (s) => s.clear());
}

export const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;
