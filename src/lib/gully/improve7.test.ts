import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { GULLIES } from './theme';
import { sunFor } from './sets';

const root = (process.env.GULLY_ROOT ?? '.') + '/src/lib/gully';

describe('Gully Cricket improvements, round 7', () => {
  it('every gully has its own set', () => {
    const src = fs.readFileSync(path.join(root, 'sets.ts'), 'utf8');
    for (let g = 1; g <= 10; g++) expect(src.includes(`gully === ${g}`), `gully ${g}`).toBe(true);
  });
  it('the light follows the time of day: day, a warm low evening sun, a dim cool night', () => {
    const day = sunFor(GULLIES[0]), evening = sunFor(GULLIES[4]), night = sunFor(GULLIES[9]);
    expect(day.pos[1]).toBeGreaterThan(evening.pos[1]);
    expect(evening.color).not.toBe(day.color);
    expect(night.intensity).toBeLessThan(day.intensity);
    expect(night.sky).toBeLessThan(day.sky);
  });
  it('the set dressing never touches the ball: sets.ts uses no rules from the game', () => {
    const src = fs.readFileSync(path.join(root, 'sets.ts'), 'utf8');
    expect(src.includes("from './sim'")).toBe(false);
    expect(src.includes("from './maker'")).toBe(false);
  });
  it('the 3D picture builds its lane from the sets, not from its own old gully code', () => {
    const src = fs.readFileSync(path.join(root, 'render3d.ts'), 'utf8');
    expect(src.includes('buildSet(')).toBe(true);
    expect(src.includes('over.gully === 3')).toBe(false);
  });
});
