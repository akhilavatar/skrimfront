import { describe, expect, it } from 'vitest';
import { addEntry, beatLink, cleanName, familyCode, familyRound, readBeat, readFamily, type Family } from './share';

describe('UPI Scam Buster sharing', () => {
  it('beat links carry a fair score', () => {
    expect(beatLink(12, 950, 'https://x')).toBe('https://x/games/scambuster?level=12&beat=950');
    expect(beatLink('daily', 99999, 'https://x')).toContain('beat=2000');
    expect(readBeat('2001')).toBeNull();
    expect(readBeat('700')).toBe(700);
  });

  it('a family board keeps the best score per name, sorted, and survives the link', () => {
    let f: Family = { ref: { kind: 'daily', key: '2027-01-05' }, total: 8, entries: [] };
    f = addEntry(f, { name: 'Mummy', score: 900, right: 6 });
    f = addEntry(f, { name: 'Ravi', score: 1200, right: 8 });
    f = addEntry(f, { name: 'Mummy', score: 700, right: 5 });
    expect(f.entries.map((e) => e.name)).toEqual(['Ravi', 'Mummy']);
    expect(f.entries[1].score).toBe(900);
    const back = readFamily(familyCode(f));
    expect(back).toEqual(f);
  });

  it('names on the board are letters only, up to 12; Indian scripts work', () => {
    expect(cleanName('  Ravi <b>!!  ')).toBe('Ravi b');
    expect(cleanName('दादी')).toBe('दादी');
    expect(cleanName('https://evil.example')).toBe('httpsevilexa');
  });

  it('a broken or changed link is refused', () => {
    expect(readFamily('not-a-code')).toBeNull();
    const bad = btoa(JSON.stringify({ r: 'L1', t: 5, e: [['x', 99999, 1]] }));
    expect(readFamily(bad)).toBeNull();
  });

  it('a family round is the same for everyone, even on another day', () => {
    const a = familyRound({ kind: 'daily', key: '2027-01-05' }, 10), b = familyRound({ kind: 'daily', key: '2027-01-05' }, 10);
    expect(a).toEqual(b);
  });
});
