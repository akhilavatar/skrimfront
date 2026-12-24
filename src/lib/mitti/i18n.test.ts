import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { GOAL_KINDS } from './maker';
import { HAND_MADE } from './seasons';
import { SAYINGS, storyFor } from './story';

describe('Mitti in 5 languages', () => {
  it('every text has Hindi, Telugu, Tamil and Kannada, with the same {blanks}', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length, k).toBe(5);
      const want = (row[0].match(/\{\w+\}/g) ?? []).sort().join();
      for (const t of row) expect((t.match(/\{\w+\}/g) ?? []).sort().join(), `${k}: ${t}`).toBe(want);
    }
  });

  it('every goal kind, hand-made season and story line has a text', () => {
    for (const g of GOAL_KINDS) expect(T[`gk_${g.id}`], g.id).toBeTruthy();
    for (const s of HAND_MADE) expect(T[`hm_${s.id}`], String(s.id)).toBeTruthy();
    for (let n = 1; n <= 1000; n++) expect(T[storyFor(n).key], String(n)).toBeTruthy();
    expect(Object.keys(T).filter((k) => k.startsWith('saying_')).length).toBe(SAYINGS);
  });

  it('fills in the blanks', () => {
    expect(tr('hi', 'goal_harvest', { kg: 120 })).toBe('120 किलो फ़सल काटो');
    expect(tr('te', 'title')).toBe('మట్టి');
  });
});
