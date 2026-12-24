import { describe, expect, it } from 'vitest';
import { addEntry, beatLink, groupCode, groupOver, readBeat, readGroup, cleanName, GROUP_MAX, type Group } from './share';
import { seasonNow } from './season';

describe('Gully Cricket sharing', () => {
  it('beat links carry a score within the ceiling', () => {
    expect(beatLink(12, 345, 'https://x')).toBe('https://x/games/gully?level=12&beat=345');
    expect(beatLink('daily', 99999, 'https://x')).toContain('beat=1000');
    expect(readBeat('1001')).toBeNull();
    expect(readBeat('250')).toBe(250);
  });
  it('a group board round-trips, keeps the best per name, and refuses bad links', () => {
    let g: Group = { ref: { kind: 'level', n: 40 }, target: 15, entries: [] };
    g = addEntry(g, { name: 'Asha', score: 300, runs: 12 });
    g = addEntry(g, { name: 'Asha', score: 200, runs: 9 });
    g = addEntry(g, { name: 'రవి', score: 500, runs: 16 });
    expect(g.entries.map((e) => e.name)).toEqual(['రవి', 'Asha']);
    expect(readGroup(groupCode(g))).toEqual(g);
    expect(readGroup('not-a-code')).toBeNull();
    const bad = btoa(JSON.stringify({ r: 'L1', t: 15, e: [['x', 99999, 1]] }));
    expect(readGroup(bad)).toBeNull();
    for (let i = 0; i < 12; i++) g = addEntry(g, { name: `Kid ${'abcdefghijkl'[i]}`, score: i * 10, runs: i });
    expect(g.entries.length).toBe(GROUP_MAX);
  });
  it('names are letters only, up to 12', () => {
    expect(cleanName('  <b>Raju</b> 123!! ')).toBe('bRajub');
    expect(cleanName('Abcdefghijklmnop').length).toBe(12);
  });
  it('a group challenge plays the same 6 balls for everyone', () => {
    expect(JSON.stringify(groupOver({ kind: 'level', n: 77 }).deliveries)).toBe(JSON.stringify(groupOver({ kind: 'level', n: 77 }).deliveries));
    expect(groupOver({ kind: 'daily', key: '2027-02-01' }).target).toBe(groupOver({ kind: 'daily', key: '2027-02-01' }).target);
  });
  it('the season event is on only in its dates', () => {
    expect(seasonNow(new Date('2027-04-10T12:00:00Z'))?.id).toBe('big');
    expect(seasonNow(new Date('2027-08-10T12:00:00Z'))).toBeNull();
  });
});
