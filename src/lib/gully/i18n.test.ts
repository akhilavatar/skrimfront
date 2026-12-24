import { describe, expect, it } from 'vitest';
import { T } from './i18n';

const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('Gully Cricket languages', () => {
  it('every line is in all 5 languages, with the same {slots}', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length, k).toBe(5);
      for (const x of row.slice(1)) { expect(x, k).toBeTruthy(); expect(slots(x), k).toBe(slots(row[0])); }
    }
  });
  it('no real team, player or league names in any language', () => {
    const banned = /\b(IPL|BCCI|ICC|World Cup)\b|Dhoni|Kohli|Tendulkar|Sachin|Rohit|Mumbai Indians|Chennai Super/i;
    for (const row of Object.values(T)) for (const x of row) expect(banned.test(x), x).toBe(false);
  });
});
