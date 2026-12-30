import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { GULLIES } from './theme';
import { exposureFor, floorOf, wallOf } from './look';

const root = (process.env.GULLY_ROOT ?? '.') + '/src/lib/gully';
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('Gully Cricket improvements, round 8', () => {
  it('each gully has its own floor and walls', () => {
    expect(floorOf(5)).toBe('sand');
    expect(floorOf(7)).toBe('wet');
    expect(floorOf(4)).toBe('tiles');
    expect(wallOf(2)).toBe('brick');
    expect(wallOf(1)).toBe('plaster');
    for (let g = 1; g <= 10; g++) { expect(floorOf(g)).toBeTruthy(); expect(wallOf(g)).toBeTruthy(); }
  });
  it('night lanes get a little more exposure so they still read', () => {
    expect(exposureFor(GULLIES[9])).toBeGreaterThan(exposureFor(GULLIES[0]));
  });
  it('the 3D picture uses filmic tone mapping, toon people, painted textures, a sky and blob shadows', () => {
    const src = read('render3d.ts');
    for (const k of ['ACESFilmicToneMapping', 'MeshToonMaterial', 'surfaceTexture(', 'skyDome(', 'addContactShade(', "fadeTexture('blob')"]) expect(src.includes(k), k).toBe(true);
  });
  it('nothing is downloaded: every picture is painted in code', () => {
    const src = read('look.ts');
    expect(/TextureLoader|fetch\(|\.png|\.jpg|https?:/.test(src)).toBe(false);
  });
  it('the 2D picture gets the shade at the walls, wires, posters, shadows and a soft edge', () => {
    const src = read('render2d.ts');
    for (const k of ['POSTERS', 'createRadialGradient', 'rgba(0,0,0,0.22)']) expect(src.includes(k), k).toBe(true);
  });
});
