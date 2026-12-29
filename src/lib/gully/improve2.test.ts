import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { T } from './i18n';
import { netsOver, NETS_BALLS } from './maker';
import { arrivalOf, resolve } from './sim';

const ROOT: string = process.env.GULLY_ROOT ?? process.cwd();
const FILES = ['src/screens/GullyCricketScreen.tsx', 'src/components/gully/HowToSheet.tsx', 'src/components/gully/SettingsSheet.tsx', 'src/components/gully/GearSheet.tsx', 'src/components/gully/ShareGully.tsx'];

describe('Gully Cricket improvements, round 2', () => {
  it('every fixed text key the screens use exists in all five languages', () => {
    for (const f of FILES) {
      const src: string = fs.readFileSync(path.join(ROOT, f), 'utf8');
      for (const m of src.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)) {
        expect(T[m[1]], `${f}: ${m[1]}`).toBeDefined();
        expect(T[m[1]].length, `${f}: ${m[1]}`).toBe(5);
      }
    }
  });
  it('the guided first overs have their tips', () => {
    for (const k of ['intro_tip1', 'intro_tip2', 'intro_tip3']) expect(T[k]?.length, k).toBe(5);
  });
  it('the nets have a long run of balls, no target to chase and nothing in the lane', () => {
    const o = netsOver(7);
    expect(o.deliveries.length).toBe(NETS_BALLS);
    expect(o.target).toBeGreaterThan(36);
    expect(o.objects?.length ?? 0).toBe(0);
    expect(o.rule).toBeUndefined();
    // every ball can be hit with perfect timing
    for (const d of o.deliveries) expect(resolve(o, d, { at: arrivalOf(d), loft: false }).how).not.toBe('miss');
  });
  it('the nets are the same for the same session number', () => {
    expect(JSON.stringify(netsOver(3).deliveries)).toBe(JSON.stringify(netsOver(3).deliveries));
  });
});
