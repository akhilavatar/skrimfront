import { describe, expect, it } from 'vitest';
import * as HI from './msgMore.hi';
import * as TE from './msgMore.te';
import * as TA from './msgMore.ta';
import * as KN from './msgMore.kn';
import { fill, fillVars, pattern, PATTERNS, worldCons, worldPatterns, wordings } from './content';
import { loadMore, msgText } from './msgLangs';
import { safetyCheck } from './safety';
import { rng } from './rng';
import { BUZZ, pickVoice } from './access';

const LANGS = { hi: HI, te: TE, ta: TA, kn: KN } as const;
const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

describe('UPI Scam Buster round 10: worlds 2 to 10 in Hindi, Telugu, Tamil and Kannada', () => {
  it('has every message of worlds 2 to 10 (and their long cons) in all four languages', () => {
    for (let w = 2; w <= 10; w++) {
      for (const p of [...worldPatterns(w), ...worldCons(w).flat()]) {
        for (const [l, f] of Object.entries(LANGS)) expect(f.M_MORE[p.id], `${p.id} ${l}`).toBeTruthy();
      }
    }
  });

  it('never adds a slot English does not fill, and every line passes the safety check', () => {
    for (const [l, f] of Object.entries(LANGS)) {
      for (const [id, [title, body, why]] of Object.entries(f.M_MORE)) {
        const p = pattern(id);
        const known = new Set([...slots(p.body), ...slots(p.from), ...(p.alt ?? []).flatMap((a) => [...slots(a.body), ...slots(a.from ?? '')])]);
        for (const s of slots(body)) expect(known.has(s), `${id} ${l} {${s}}`).toBe(true);
        for (let seed = 1; seed <= 5; seed++) {
          const v = fillVars(rng(seed));
          for (const text of [fill(title, v), fill(body, v), fill(why, v)]) expect(safetyCheck(text).ok, `${id} ${l}: ${text}`).toBe(true);
        }
      }
      for (const [key, [body, why]] of Object.entries(f.MA_MORE)) {
        const [id, n] = key.split('#');
        expect(Number(n)).toBeGreaterThan(0);
        expect(Number(n)).toBeLessThan(wordings(pattern(id)));
        const v = fillVars(rng(3));
        for (const text of [fill(body, v), fill(why, v)]) expect(safetyCheck(text).ok, `${key} ${l}: ${text}`).toBe(true);
      }
    }
  });

  it('shows a picked wording in the language once it has loaded', async () => {
    expect(await loadMore('hi')).toBe(true);
    const key = Object.keys(HI.MA_MORE)[0];
    const [id, n] = key.split('#');
    const m = msgText('hi', id, pattern(id).from, n)!;
    expect(m.body).toBe(HI.MA_MORE[key][0]);
    expect(msgText('en', id, pattern(id).from, n)).toBeUndefined();
    expect(PATTERNS.length).toBeGreaterThan(0);
  });

  it('picks the phone voice for the language, and buzzes differently for right and wrong', () => {
    const voices = [{ lang: 'en-US' }, { lang: 'hi-IN' }, { lang: 'ta_IN' }];
    expect(pickVoice(voices, 'hi')?.lang).toBe('hi-IN');
    expect(pickVoice(voices, 'ta')?.lang).toBe('ta_IN');
    expect(pickVoice(voices, 'kn')).toBeNull();
    expect(BUZZ.right.length).not.toBe(BUZZ.wrong.length);
  });
});
