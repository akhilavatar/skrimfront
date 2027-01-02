/** Gyana Kosha: finding an entry by any of its names, in Roman letters or Devanagari. */
import { toIast } from '../script';
import type { KoshaEntry } from './types';

/** Lower case, accents dropped (ā → a, ṣ → s), long vowels folded, so "Shiva", "Śiva" and "siva" all match. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/sh/g, 's')
    .replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u')
    .replace(/[^a-z0-9\u0900-\u097f ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function haystack(e: KoshaEntry): { names: string; rest: string } {
  const names = [e.name, ...(e.alt ?? []), e.sa ?? '', e.sa ? toIast(e.sa) : ''].map(fold).join(' | ');
  return { names, rest: fold(`${e.short} ${(e.list ?? []).map((l) => l.name).join(' ')}`) };
}

const cache = new WeakMap<KoshaEntry, { names: string; rest: string }>();

/** Best matches first: names starting with the words, then names containing them, then the description. */
export function searchEntries(entries: KoshaEntry[], query: string, limit = 40): KoshaEntry[] {
  const q = fold(query);
  if (!q) return [];
  const words = q.split(' ');
  const scored: { e: KoshaEntry; s: number }[] = [];
  for (const e of entries) {
    let h = cache.get(e);
    if (!h) { h = haystack(e); cache.set(e, h); }
    let s = 0;
    for (const w of words) {
      if (h.names.startsWith(w) || h.names.includes(` ${w}`) || h.names.includes(`| ${w}`)) s += 3;
      else if (h.names.includes(w)) s += 2;
      else if (h.rest.includes(w)) s += 1;
      else { s = 0; break; }
    }
    if (s > 0) scored.push({ e, s });
  }
  scored.sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name));
  return scored.slice(0, limit).map((x) => x.e);
}
