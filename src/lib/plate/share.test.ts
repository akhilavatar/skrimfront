import { describe, expect, it } from 'vitest';
import { addEntry, beatLink, cleanName, groupCode, groupPlate, readBeat, readGroup, type Group } from './share';
import { weeklyPlate } from './daily';
import { carefulInputs, result } from './sim';
import { WEDDINGS_MADE } from './levels';

describe('Shaadi Plate Stack sharing', () => {
  it('beat links carry a score that is read back safely', () => {
    expect(beatLink(42, 1234.6, 'https://x')).toBe('https://x/games/platestack?level=42&beat=1235');
    expect(readBeat('1235')).toBe(1235);
    expect(readBeat('99999')).toBeNull();
    expect(readBeat('abc')).toBeNull();
  });
  it('a group board keeps each name\'s best score and survives the link', () => {
    let g: Group = { ref: { kind: 'level', n: 77 }, entries: [] };
    g = addEntry(g, { name: 'Priya', score: 900, height: 20 });
    g = addEntry(g, { name: 'Ravi', score: 1200, height: 24 });
    g = addEntry(g, { name: 'Priya', score: 600, height: 10 });
    expect(g.entries.map((e) => [e.name, e.score])).toEqual([['Ravi', 1200], ['Priya', 900]]);
    expect(readGroup(groupCode(g))).toEqual(g);
    expect(readGroup('not-a-board')).toBeNull();
    expect(cleanName('  <b>Anu!!</b> ')).toBe('bAnub');
    expect(groupPlate({ kind: 'level', n: 77 })?.id).toBe(77);
  });
  it('this week\'s plate is a challenge plate the careful player can finish', () => {
    const p = weeklyPlate('2027-01-04', WEDDINGS_MADE);
    expect(p.kind).toBe('challenge');
    expect(JSON.stringify(weeklyPlate('2027-01-04', WEDDINGS_MADE))).toBe(JSON.stringify(p));
    expect(result(p, carefulInputs(p).state).won).toBe(true);
  });
});
