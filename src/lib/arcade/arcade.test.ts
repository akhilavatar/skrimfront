import { describe, expect, it } from 'vitest';
import { decodeInputs, encodeInputs } from './inputs';
import { arcadeDay, arcadeWeek } from './days';
import { kindAt, levelOpen, nextInPart, partOpen } from './parts';
import { makeShare, readBeat } from './share';
import { COMMON } from './i18n';

describe('the arcade kit', () => {
  it('writes and reads recorded moves, and turns down bad ones', () => {
    const ins = [{ f: 0, c: 'g' }, { f: 70, c: 'n' }, { f: 70, c: 'b' }, { f: 4000, c: 's12' }];
    expect(decodeInputs(encodeInputs(ins), 10_000)).toEqual(ins);
    expect(decodeInputs('5.g,4.b', 100)).toBeNull();
    expect(decodeInputs('5.G', 100)).toBeNull();
    expect(decodeInputs('zzzz.g', 100)).toBeNull();
    expect(decodeInputs('1.x', 100, (c) => c === 'g')).toBeNull();
  });
  it('the day starts at 6 AM IST and the week on Monday', () => {
    expect(arcadeDay(Date.UTC(2027, 0, 5, 0, 29))).toBe('2027-01-04');
    expect(arcadeDay(Date.UTC(2027, 0, 5, 0, 31))).toBe('2027-01-05');
    expect(arcadeWeek(Date.UTC(2027, 0, 7, 12))).toBe('2027-01-04');
  });
  it('a part opens after level 100 of the one before', () => {
    const p = (h: number) => ({ highestLevel: h, stars: '', totalStars: 0, bestScore: 0 });
    const all = [p(99), p(0), ...Array.from({ length: 8 }, () => p(0))];
    expect(partOpen(all, 2)).toBe(false);
    all[0] = p(100);
    expect(partOpen(all, 2)).toBe(true);
    expect(nextInPart(all, 2)).toBe(1_001);
    expect(levelOpen(all, 1_002)).toBe(false);
    expect([kindAt(7), kindAt(20), kindAt(300), kindAt(1_000)]).toEqual(['normal', 'challenge', 'boss', 'finale']);
  });
  it('group boards keep each name\'s best and read back', () => {
    const S = makeShare('/games/x', 'x', 10);
    let g = S.addEntry({ ref: { kind: 'level', n: 12 }, entries: [] }, { name: 'Asha', score: 900, x: 0.5 });
    g = S.addEntry(g, { name: 'Asha', score: 700, x: 0.1 });
    g = S.addEntry(g, { name: 'Ravi', score: 1200, x: 40 });
    expect(g.entries).toEqual([{ name: 'Ravi', score: 1200, x: 10 }, { name: 'Asha', score: 900, x: 0.5 }]);
    expect(S.readGroup(S.groupCode(g))).toEqual(g);
    expect(S.readGroup('not-a-board')).toBeNull();
    expect(S.beatLink(5, 1234.4, 'https://a.b')).toBe('https://a.b/games/x?level=5&beat=1234');
    expect(readBeat('3001')).toBeNull();
  });
  it('every shared line has all five languages', () => {
    const bad = Object.entries(COMMON).filter(([, row]) => row.length < 5 || row.some((x) => !x)).map(([k]) => k);
    expect(bad).toEqual([]);
    const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
    expect(Object.entries(COMMON).filter(([, row]) => row.some((s) => holes(s) !== holes(row[0]))).map(([k]) => k)).toEqual([]);
  });
});
