import { describe, expect, it } from 'vitest';
import { addEntry, ALL_PATH_LESSONS, DIARY_MAX, learnedToday, NO_STREAK, normalizeDiary, NOTES_MAX, pathProgress, PATHS, streakNow, type Entry } from './diary';
import { LESSONS } from './lessons';

const day = (s: string) => Date.parse(`${s}T06:00:00Z`);

describe('Kheti Diary', () => {
  it('puts every lesson in exactly one path', () => {
    const all = ALL_PATH_LESSONS();
    expect(PATHS.length).toBe(10);
    for (const l of LESSONS) expect(all.filter((x) => x === l.id).length).toBe(1);
    expect(all.length).toBe(LESSONS.length);
  });

  it('counts a path only over lessons that may show', () => {
    const p = pathProgress('soil', ['mulch', 'compost'], ['mulch'], (id) => id !== 'zeroTill');
    expect(p).toEqual({ met: 2, passed: 1, total: PATHS.find((x) => x.id === 'soil')!.lessons.length - 1 });
  });

  it('keeps the streak for learning on days in a row, India time', () => {
    let s = learnedToday(NO_STREAK, day('2027-01-01'));
    s = learnedToday(s, day('2027-01-01') + 3600_000);
    expect(s.count).toBe(1);
    s = learnedToday(s, day('2027-01-02'));
    expect(s.count).toBe(2);
    expect(streakNow(s, day('2027-01-03'))).toBe(2);
    expect(streakNow(s, day('2027-01-04'))).toBe(0);
    s = learnedToday(s, day('2027-01-05'));
    expect(s.count).toBe(1);
    expect(s.best).toBe(2);
  });

  it('keeps the diary short, dropping old entries before notes', () => {
    const d: Entry[] = [];
    addEntry(d, { at: 1, kind: 'note', ref: 'my first note' });
    for (let k = 0; k < DIARY_MAX + 20; k++) addEntry(d, { at: k + 2, kind: 'tried', ref: 'water' });
    expect(d.length).toBe(DIARY_MAX);
    expect(d[0].kind).toBe('note');
    for (let k = 0; k < NOTES_MAX + 5; k++) addEntry(d, { at: 1000 + k, kind: 'note', ref: `n${k}` });
    expect(d.filter((e) => e.kind === 'note').length).toBe(NOTES_MAX);
    addEntry(d, { at: 5, kind: 'note', ref: '   ' });
    expect(d[d.length - 1].ref).not.toBe('   ');
  });

  it('opens a broken diary', () => {
    expect(normalizeDiary([{ at: 1, kind: 'met', ref: 'mulch' }, { kind: 'bad' }, null, 'x'])).toEqual([{ at: 1, kind: 'met', ref: 'mulch' }]);
  });
});
