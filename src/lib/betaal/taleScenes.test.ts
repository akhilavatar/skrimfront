import { describe, expect, it } from 'vitest';
import { castToScene, sceneFor, SCENES, STORY_SCENES } from './taleScenes';
import { TALES } from './tales';

describe('Vikram aur Betaal tale pictures', () => {
  it('has a hand-drawn row for every scene of all 25 tales', () => {
    for (const t of TALES) {
      expect(SCENES[t.id]?.length).toBe(t.scenes.length);
      for (const row of SCENES[t.id]) {
        expect(row.figs.length + (row.props ?? []).length).toBeGreaterThan(0);
        for (const [, x] of [...row.figs, ...(row.props ?? [])]) expect(x >= 0 && x <= 320).toBe(true);
      }
    }
    expect(STORY_SCENES).toHaveLength(4);
  });

  it('turns a cast of emoji into pieces when a row is missing', () => {
    const row = castToScene(['👑', '🐅', '🪔', '🤷']);
    expect(row.figs.map((f) => f[0])).toEqual(['king', 'tiger']);
    expect(row.props?.map((p) => p[0])).toEqual(['lamp']);
    expect(castToScene(['🪙🪙🪙']).props).toHaveLength(3);
    expect(sceneFor(99, 0, ['👸']).figs[0][0]).toBe('princess');
    expect(sceneFor(1, 0)).toBe(SCENES[1][0]);
    // every tale's own cast maps to at least one piece
    for (const t of TALES) for (const cast of t.cast) {
      const r = castToScene(cast);
      expect(r.figs.length + (r.props ?? []).length).toBeGreaterThan(0);
    }
  });
});
