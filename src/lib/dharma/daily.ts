/**
 * Sanatana Dharma round 5: the verse of the day. Everyone gets the same verse
 * on the same Indian calendar day, worked out from the date alone, so no
 * server is needed and it changes at midnight IST.
 */
import { GITA_CHAPTERS } from './gita/chapters';

/** YYYY-MM-DD in India (IST). */
export function indiaDay(at: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

/** A small fixed hash so nearby days land far apart in the Gita. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function verseOfDay(day: string = indiaDay()): { chapter: number; verse: number } {
  const total = GITA_CHAPTERS.reduce((n, c) => n + c.verses, 0);
  let k = hash(`gita-${day}`) % total;
  for (const c of GITA_CHAPTERS) {
    if (k < c.verses) return { chapter: c.n, verse: k + 1 };
    k -= c.verses;
  }
  return { chapter: 2, verse: 47 };
}

/** The text of a verse card shared as a post in the World. */
export function verseCardText(chapter: number, verse: number, sanskrit: string[], meaning: string): string {
  return [
    `🪔 Bhagavad Gita ${chapter}.${verse}`,
    '',
    sanskrit.map((l, i) => `${l} ${i === sanskrit.length - 1 ? '॥' : '।'}`).join('\n'),
    '',
    meaning,
    '',
    'Shared from the Yuga Yatra',
  ].join('\n');
}
