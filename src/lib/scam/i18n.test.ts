import { describe, expect, it } from 'vitest';
import { T } from './i18n';
import { cardText, msgText, TRANSLATED } from './msgLangs';
import { fillVars, fill, pattern, worldPatterns, worldCons } from './content';
import { LEARN } from './learn';
import { safetyCheck } from './safety';
import { rng } from './rng';

const LANGS = ['hi', 'te', 'ta', 'kn'] as const;
const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('UPI Scam Buster languages', () => {
  it('every game line is in all 5 languages, with the same {slots}', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length, k).toBe(5);
      for (const x of row.slice(1)) expect(slots(x), k).toBe(slots(row[0]));
    }
  });

  it('every message of world 1 (and its long cons) is translated, with the same slots, and passes the safety check', () => {
    const w1 = [...worldPatterns(1), ...worldCons(1).flat()].map((p) => p.id);
    for (const id of w1) expect(TRANSLATED).toContain(id);
    for (const id of TRANSLATED) {
      const p = pattern(id);
      for (const l of LANGS) {
        const m = msgText(l, id, p.from)!;
        expect(m, `${id} ${l}`).toBeTruthy();
        // a translation may drop a slot, but never add one English doesn't fill
        for (const s of slots(m.body).split(',').filter(Boolean)) expect(slots(p.body + p.from).includes(s), `${id} ${l} ${s}`).toBe(true);
        for (let seed = 1; seed <= 30; seed++) {
          const v = fillVars(rng(seed));
          for (const text of [fill(m.body, v), fill(m.why, v)]) expect(safetyCheck(text).ok, `${id} ${l}: ${text}`).toBe(true);
        }
      }
    }
  });

  it('every what-to-do card is in all 4 Indian languages, with the same number of lines', () => {
    for (const c of LEARN) for (const l of LANGS) {
      const tx = cardText(l, c.id);
      expect(tx, `${c.id} ${l}`).toBeTruthy();
      expect(tx!.lines.length, `${c.id} ${l}`).toBe(c.lines.length);
    }
  });
});
