import { describe, expect, it } from 'vitest';
import { buildBoard, levelConfig } from './engine';
import { obstacleAt, SCENES, sceneFor } from './scenes';

describe('Snake scenes', () => {
  it('every level has a scene, a time, weather and a real place — the same for everyone', () => {
    for (let L = 1; L <= 10000; L += 7) {
      const a = sceneFor(L), b = sceneFor(L);
      expect(a).toEqual(b);
      expect(a.label).toMatch(/^📍 .+, .+$/);
      expect(a.scene.places.some(([p, st]) => p === a.place && st === a.state)).toBe(true);
      expect(a.scene.weathers.includes(a.weather) || (L <= 6 && a.weather === 'clear')).toBe(true);
    }
  });
  it('starts in the village in clear weather, and visits every scene', () => {
    expect(sceneFor(1).scene.id).toBe('village');
    for (let L = 1; L <= 6; L++) expect(['clear', 'snow']).toContain(sceneFor(L).weather);
    const seen = new Set(Array.from({ length: 36 }, (_, i) => sceneFor(i + 1).scene.id));
    expect(seen.size).toBe(SCENES.length);
  });
  it('the place changes level to level (not stuck on one district)', () => {
    const places = new Set(Array.from({ length: 300 }, (_, i) => sceneFor(i + 1).label));
    expect(places.size).toBeGreaterThan(40);
  });
  it('snow only falls in the mountains; deserts stay dry', () => {
    for (let L = 1; L <= 3000; L++) {
      const s = sceneFor(L);
      if (s.weather === 'snow') expect(s.scene.id).toBe('snow');
      if (s.scene.id === 'desert' || s.scene.id === 'rann') expect(s.weather).toBe('clear');
    }
  });
  it('tough levels get a sunset or night look, the festival is always at night', () => {
    for (let L = 10; L <= 2000; L += 10) expect(['sunset', 'night']).toContain(sceneFor(L).time);
    for (let L = 1; L <= 2000; L++) if (sceneFor(L).scene.id === 'festival') expect(sceneFor(L).time).toBe('night');
  });
  it('every wall cell gets an obstacle shape from its scene (stable per cell)', () => {
    for (const L of [5, 77, 1234, 9999]) {
      const b = buildBoard(levelConfig(L).level), sc = sceneFor(L).scene;
      for (let c = 0; c < b.size * b.size; c++) if (b.walls[c]) {
        expect(sc.obstacles).toContain(obstacleAt(sc, L, c));
        expect(obstacleAt(sc, L, c)).toBe(obstacleAt(sc, L, c));
      }
    }
  });
});
