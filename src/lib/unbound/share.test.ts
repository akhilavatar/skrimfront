import { describe, expect, it } from 'vitest';
import { addEntry, cleanName, fasterLink, groupCode, readBeat, readGroup, readRef, type Group } from './share';

describe('India Unbound sharing', () => {
  it('makes a "Solve it faster" link for a case, the daily case or the weekly challenge', () => {
    expect(fasterLink({ kind: 'case', n: 1234 }, 2500, 22, 'https://x')).toBe('https://x/games/india-unbound?friend=C1234&beat=2500&mins=22');
    expect(readRef('D2027-01-05')).toEqual({ kind: 'daily', key: '2027-01-05' });
    expect(readRef('C10001')).toBeNull();
    expect(readRef('X1')).toBeNull();
    expect(readBeat('3001')).toBeNull();
  });
  it('keeps each name’s best score on the group board, and reads back only good boards', () => {
    let g: Group = { ref: { kind: 'case', n: 50 }, entries: [] };
    g = addEntry(g, { name: 'Priya', score: 2000, mins: 25 });
    g = addEntry(g, { name: 'Ravi', score: 2200, mins: 30 });
    g = addEntry(g, { name: 'Priya', score: 2000, mins: 20 });
    expect(g.entries.map((e) => `${e.name}:${e.mins}`)).toEqual(['Ravi:30', 'Priya:20']);
    expect(readGroup(groupCode(g))).toEqual(g);
    expect(readGroup('not-a-board')).toBeNull();
    expect(cleanName('  <b>Anu</b>123 ')).toBe('bAnub');
  });
});
