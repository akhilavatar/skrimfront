import { describe, expect, it } from 'vitest';
import { LAYOUT, MAP_W, PLOT, PLOT_TILES, SPOTS, START, TRIAL_TILES, cellAt, findPath, plotIndex, plotTile, spotCells, spotNear, walkable } from './map';
import { newWorld, normalize } from './state';

describe('Kheti Duniya village map', () => {
  it('has rows of the same width', () => {
    for (const row of LAYOUT) expect(row.length).toBe(MAP_W);
  });

  it('lets you walk from home to every place', () => {
    for (const s of SPOTS) {
      expect(walkable(s.door.x, s.door.y)).toBe(true);
      expect(spotCells(s).length).toBeGreaterThan(0);
      const p = findPath(START, s.door);
      if (s.door.x !== START.x || s.door.y !== START.y) expect(p.length).toBeGreaterThan(0);
      const end = p.length ? p[p.length - 1] : START;
      expect(end).toEqual(s.door);
    }
  });

  it('never walks through a building, tree or water', () => {
    const p = findPath(START, { x: 17, y: 10 });
    for (const t of p) expect(walkable(t.x, t.y)).toBe(true);
    for (let i = 1; i < p.length; i++) expect(Math.abs(p[i].x - p[i - 1].x) + Math.abs(p[i].y - p[i - 1].y)).toBe(1);
  });

  it('stops next to a place you tap that cannot be walked on', () => {
    const p = findPath(START, { x: 13, y: 1 }); // the Pathshala roof
    const end = p[p.length - 1];
    expect(walkable(end.x, end.y)).toBe(true);
  });

  it('knows the place in front of you', () => {
    for (const s of SPOTS) expect(spotNear(s.door.x, s.door.y)?.id).toBe(s.id);
  });

  it('has a 6 by 4 plot and 6 try-it beds', () => {
    expect(PLOT_TILES).toBe(24);
    for (let i = 0; i < PLOT_TILES; i++) {
      const t = plotTile(i);
      expect(cellAt(t.x, t.y)).toBe('F');
      expect(plotIndex(t.x, t.y)).toBe(i);
    }
    expect(plotIndex(PLOT.x - 1, PLOT.y)).toBe(-1);
    expect(TRIAL_TILES.length).toBe(6);
  });

  it('opens any old or broken save', () => {
    expect(normalize(null).pos).toEqual(START);
    expect(normalize({ pos: { x: 'a' } }).pos.x).toBe(START.x);
    expect(normalize(newWorld(5)).createdAt).toBe(5);
  });
});
