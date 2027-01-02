/**
 * Gyana Kosha: loads the library one file at a time, so a volume only
 * downloads when someone opens it (or searches). Each file holds the entries
 * of one or more volumes.
 */
import type { KoshaEntry } from './types';

type Loader = () => Promise<{ default: KoshaEntry[] }>;

/** Data files, added round by round. */
const FILES: Record<string, Loader> = {
  vedas: () => import('./data/vedas'),
  scriptures: () => import('./data/scriptures'),
  deities: () => import('./data/deities'),
  avatars: () => import('./data/avatars'),
  cosmos: () => import('./data/cosmos'),
  navagraha: () => import('./data/navagraha'),
  temples: () => import('./data/temples'),
  divyadesam: () => import('./data/divyadesam'),
  sages: () => import('./data/sages'),
  world: () => import('./data/world'),
  practice: () => import('./data/practice'),
  history: () => import('./data/history'),
};

/** Which files hold each volume's entries. */
export const VOLUME_FILES: Record<number, string[]> = {
  1: ['vedas'],
  2: ['vedas'],
  3: ['scriptures'],
  4: ['deities'],
  5: ['avatars'],
  6: ['cosmos'],
  7: ['navagraha'],
  8: ['sages'],
  9: ['world'],
  10: ['world'],
  11: ['world'],
  12: ['temples', 'divyadesam', 'navagraha'],
  13: ['world'],
  14: ['practice'],
  15: ['practice'],
  16: ['practice'],
  17: ['history'],
};

/** Every data file (the tests check them all). */
export const DATA_FILES = FILES;

const loaded = new Map<string, KoshaEntry[]>();
const byId = new Map<string, KoshaEntry>();

async function loadFile(name: string): Promise<KoshaEntry[]> {
  const hit = loaded.get(name);
  if (hit) return hit;
  const load = FILES[name];
  if (!load) return [];
  const list = (await load()).default;
  loaded.set(name, list);
  for (const e of list) byId.set(e.id, e);
  return list;
}

/** True when the volume has entries in this version of the app. */
export const volumeReady = (n: number) => (VOLUME_FILES[n] ?? []).length > 0;

/** A volume's entries, in the order they were written. */
export async function loadVolume(n: number): Promise<KoshaEntry[]> {
  const lists = await Promise.all((VOLUME_FILES[n] ?? []).map(loadFile));
  return lists.flat().filter((e) => e.vol === n);
}

/** Everything (for search and links between volumes). */
export async function loadAll(): Promise<KoshaEntry[]> {
  const lists = await Promise.all(Object.keys(FILES).map(loadFile));
  return lists.flat();
}

/** One entry by id, loading what it takes. */
export async function entryById(id: string): Promise<KoshaEntry | null> {
  if (byId.has(id)) return byId.get(id)!;
  await loadAll();
  return byId.get(id) ?? null;
}

/** An entry already loaded (for names of related entries), or null. */
export const knownEntry = (id: string): KoshaEntry | null => byId.get(id) ?? null;

export const LENS_LABEL: Record<string, { label: string; tone: string }> = {
  scripture: { label: 'In scripture', tone: '#fcd34d' },
  tradition: { label: 'Tradition', tone: '#fdba74' },
  history: { label: 'History', tone: '#86efac' },
  academic: { label: 'Scholars say', tone: '#93c5fd' },
  disputed: { label: 'Disputed', tone: '#fca5a5' },
  devotional: { label: 'Devotion today', tone: '#f0abfc' },
};

export const TYPE_LABEL: Record<string, string> = {
  scripture: 'Scripture', deity: 'Deity', avatar: 'Avatar', graha: 'Graha', temple: 'Temple', circuit: 'Temple circuit',
  sage: 'Sage or saint', person: 'Person', dynasty: 'Dynasty', being: 'Beings', place: 'Sacred place', loka: 'World (loka)', time: 'Time',
  event: 'Event', darshana: 'Darshana', tradition: 'Tradition', science: 'Science or art', ritual: 'Ritual', festival: 'Festival', concept: 'Idea',
};
