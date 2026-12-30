import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { speedCheck, takeHeaviest, type HqStep } from '../awaaz/hqSteps';
import { GULLIES } from './theme';
import { dofOn, lightKind, lumaOf, mirrorOf, puddleAlpha, roughFrom, SURFACE_FEEL, HQ_MIN_FPS } from './hq';

const root = (process.env.GULLY_ROOT ?? '.') + '/src/lib/gully';
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('Gully Cricket improvements, round 9 (the High picture)', () => {
  it('lights each gully by its time of day', () => {
    expect(lightKind({ night: 0 })).toBe('day');
    expect(lightKind({ night: 0.3 })).toBe('evening');
    expect(lightKind({ night: 0.8 })).toBe('night');
    for (const g of GULLIES) expect(['day', 'evening', 'night']).toContain(lightKind(g));
  });
  it('depth of field only on the six camera and the replay', () => {
    expect(dofOn('six')).toBe(true);
    expect(dofOn('replay')).toBe(true);
    expect(dofOn('base')).toBe(false);
    expect(dofOn('follow')).toBe(false);
  });
  it('mirrors only where there is water: the monsoon road and the sea', () => {
    expect(mirrorOf(7)).toBe('puddles');
    expect(mirrorOf(5)).toBe('sea');
    expect([1, 2, 3, 4, 6, 8, 9, 10].map(mirrorOf).every((m) => m === null)).toBe(true);
  });
  it('makes roughness from the painting: dark parts rougher, never mirror-smooth', () => {
    const px = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]);
    const l = lumaOf(px);
    expect(l[0]).toBeCloseTo(1, 3); expect(l[1]).toBe(0);
    const r = roughFrom(l, [0.3, 0.6]);
    expect(r[1]).toBe(Math.round(0.3 * 255));
    expect(r[5]).toBe(Math.round(0.6 * 255));
    // a near-mirror road throws the low sun back as a big glare, so nothing goes below 0.3
    for (const f of Object.values(SURFACE_FEEL)) expect(f.rough[0]).toBeGreaterThanOrEqual(0.3);
  });
  it('puddles let some of the mirror through and stay mostly road', () => {
    const a = puddleAlpha(64, 7);
    let low = 0, full = 0;
    for (let i = 0; i < a.length; i += 4) { if (a[i] < 200) low++; if (a[i] === 255) full++; }
    expect(low).toBeGreaterThan(0);
    expect(full).toBeGreaterThan((a.length / 4) * 0.6);
    for (let i = 0; i < a.length; i += 4) expect(a[i]).toBeGreaterThanOrEqual(Math.round(0.35 * 255) - 1);
  });
  it('the speed check turns the heaviest effect off first', () => {
    const offs: string[] = [];
    const steps: HqStep[] = [['shadows', 3], ['mirror', 3.5], ['bloom', 2]].map(([n, w]) => ({ name: n as string, weight: w as number, off: () => offs.push(n as string) }));
    expect(speedCheck(200, 5, HQ_MIN_FPS)?.pass).toBe(false);
    takeHeaviest(steps);
    expect(offs).toEqual(['mirror']);
  });
  it('only a player who picks High gets it; Auto keeps the round 8 picture', () => {
    const screen = fs.readFileSync(path.join(process.env.GULLY_ROOT ?? '.', 'src/screens/GullyCricketScreen.tsx'), 'utf8');
    expect(screen).toContain("hq: loadQuality() === 'high'");
    const r3 = read('render3d.ts');
    expect(r3).toContain("const hq = !!opts.hq && !low;");
    // the after-effects are a separate download, only fetched for High
    expect(r3).toContain("import('./hqPost')");
    expect(/^import .*hqPost'/m.test(r3.replace("import type { Post } from './hqPost';", ''))).toBe(false);
  });
  it('nothing is downloaded: every High picture is painted in code', () => {
    const src = read('hq.ts') + read('hqPost.ts');
    expect(/TextureLoader|fetch\(|\.png|\.jpg|\.hdr|https?:/.test(src)).toBe(false);
  });
});
