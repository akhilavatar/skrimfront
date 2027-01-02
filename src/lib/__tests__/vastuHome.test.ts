import { describe, expect, it } from 'vitest';
import { directionFromHeading } from '../vastu/compass';
import { cleanLayout, toggleMissing, toggleRoom, EMPTY_HOME } from '../vastu/homeGrid';

describe('home Vastu grid', () => {
  it('turns a compass heading into one of eight directions', () => {
    expect([0, 44, 46, 90, 181, 225, 270, 314, 359, -10].map(directionFromHeading)).toEqual(['N', 'NE', 'NE', 'E', 'S', 'SW', 'W', 'NW', 'N', 'N']);
  });

  it('adds and removes rooms in a box', () => {
    let h = toggleRoom(EMPTY_HOME, 'SE', 'kitchen');
    expect(h.cells.SE).toEqual(['kitchen']);
    h = toggleRoom(h, 'SE', 'kitchen');
    expect(h.cells.SE).toEqual([]);
  });

  it('a missing box loses its rooms, and at most five boxes can be missing', () => {
    let h = toggleRoom(EMPTY_HOME, 'NE', 'pooja');
    h = toggleMissing(h, 'NE');
    expect(h.cells.NE).toEqual([]);
    for (const d of ['N', 'E', 'S', 'W', 'SW'] as const) h = toggleMissing(h, d);
    expect(h.missing).toHaveLength(5);
  });

  it('sends only what was filled in, and no plot questions for a flat', () => {
    const h = cleanLayout({ kind: 'flat', cells: { N: [], C: ['living'] }, habits: { sleepHead: 'S', cookFacing: undefined }, plot: { higherSide: 'NE' } });
    expect(h).toEqual({ kind: 'flat', cells: { C: ['living'] }, habits: { sleepHead: 'S' } });
  });
});
