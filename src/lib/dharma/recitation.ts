/**
 * Speaking Krishna round 1: the slot for a real reciter. Today no verse is
 * recorded, so the phone's Hindi voice reads the Sanskrit. When a reciter
 * records verses, put the files in public/dharma/recitation/:
 *
 *   manifest.json        { "version": 1, "reciter": "Name", "licence": "…", "verses": ["1.1", "1.2", …] }
 *   1/1.mp3              the recording of chapter 1, verse 1 (any format the browser plays: mp3, m4a, ogg)
 *   1/1.json             { "words": [[halfLine, word, startSeconds], …] }
 *
 * halfLine and word count from 0, in the order the verse's Sanskrit is
 * stored (gita/data), words split on spaces. The player then plays the
 * recording and lights up each word at its start time; the meaning is still
 * read by the phone's English voice.
 */
import type { Recitation } from './voice';

interface Manifest { version: number; verses: string[]; ext?: string }

let manifest: Promise<Set<string>> | null = null;
const cache = new Map<string, Recitation | null>();

function loadManifest(): Promise<Set<string>> {
  if (!manifest) {
    manifest = fetch('/dharma/recitation/manifest.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : { version: 1, verses: [] }))
      .then((m: Manifest) => new Set(Array.isArray(m?.verses) ? m.verses.map(String) : []))
      .catch(() => new Set<string>());
  }
  return manifest;
}

/** Checks a timing file's shape: [[line, word, seconds], …] with times in order. */
export function validTimings(words: unknown): words is [number, number, number][] {
  if (!Array.isArray(words) || !words.length) return false;
  let last = -1;
  for (const w of words) {
    if (!Array.isArray(w) || w.length !== 3 || !w.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0)) return false;
    if (w[2] < last) return false;
    last = w[2];
  }
  return true;
}

/** The recording for a verse, or null when there isn't one (the phone voice reads it). */
export async function findRecitation(chapter: number, verse: number): Promise<Recitation | null> {
  const key = `${chapter}.${verse}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const have = await loadManifest();
  if (!have.has(key)) { cache.set(key, null); return null; }
  try {
    const r = await fetch(`/dharma/recitation/${chapter}/${verse}.json`);
    const j = r.ok ? await r.json() : null;
    const rec = j && validTimings(j.words) ? { url: `/dharma/recitation/${chapter}/${verse}.${typeof j.ext === 'string' && /^[a-z0-9]{2,4}$/.test(j.ext) ? j.ext : 'mp3'}`, words: j.words } : null;
    cache.set(key, rec);
    return rec;
  } catch {
    cache.set(key, null);
    return null;
  }
}
