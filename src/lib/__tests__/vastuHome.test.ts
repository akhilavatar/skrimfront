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

import { addBox, boxFrom, doorOnEdge, EMPTY_DRAWING, northOnPlan, removeBox, resize } from '../vastu/drawing';

describe('home Vastu drawing (round 4)', () => {
  it('draws boxes inside the outline and drops tiny ones', () => {
    expect(boxFrom(EMPTY_DRAWING, { x: 35, y: 25 }, { x: 45, y: 35 }, 'kitchen')).toEqual({ room: 'kitchen', x: 35, y: 25, w: 5, h: 5 });
    expect(boxFrom(EMPTY_DRAWING, { x: 3, y: 3 }, { x: 3.5, y: 9 }, 'toilet')).toBeNull();
    const d = addBox(EMPTY_DRAWING, boxFrom(EMPTY_DRAWING, { x: 0, y: 0 }, { x: 10, y: 10 }, 'pooja'));
    expect(removeBox(d, 0).boxes).toEqual([]);
  });

  it('puts the door on the nearest edge', () => {
    expect(doorOnEdge(EMPTY_DRAWING, { x: 20, y: 2 })).toEqual({ x: 20, y: 0 });
    expect(doorOnEdge(EMPTY_DRAWING, { x: 38, y: 15 })).toEqual({ x: 40, y: 15 });
  });

  it('a smaller outline clips boxes and the door', () => {
    const d = { ...addBox(EMPTY_DRAWING, { room: 'kitchen', x: 30, y: 20, w: 10, h: 10 }), door: { x: 40, y: 15 } };
    const r = resize(d, 35, 25);
    expect(r.boxes[0]).toEqual({ room: 'kitchen', x: 30, y: 20, w: 5, h: 5 });
    expect(r.door).toEqual({ x: 35, y: 15 });
  });

  it('north on the plan turns the other way from the plan top', () => {
    expect([0, 90, 270].map(northOnPlan)).toEqual([0, 270, 90]);
  });
});

import { loadLastMode, saveLastMode } from '../vastu/homeGrid';

describe('home Vastu round 5', () => {
  it('remembers the last checked layout kind on this phone', () => {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
    const g = globalThis as unknown as { localStorage?: unknown };
    const before = g.localStorage;
    g.localStorage = ls;
    try {
      expect(loadLastMode()).toBeNull();
      saveLastMode('draw');
      expect(loadLastMode()).toBe('draw');
    } finally {
      g.localStorage = before;
    }
  });
});
