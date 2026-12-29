import { describe, expect, it } from 'vitest';
import { getOver } from './levels';
import { makeOver, makeRaw, MOMENT_FROM, momentFor } from './maker';
import { check } from './checker';
import { AIM_DEG, arrivalOf, playOver, resolve, spinny, type OverDef } from './sim';
import { tellLine, VARIANTS } from './commentary';
import { T } from './i18n';

const sample = [2, 37, 150, 488, 999, 1234, 3456, 5678, 7777, 9001];

describe('Gully Cricket improvements, round 5', () => {
  it('plain one-tap play is unchanged: the extras are all optional', () => {
    for (const n of sample) {
      const over = getOver(n);
      for (const d of over.deliveries) for (const err of [-0.1, -0.03, 0, 0.04]) for (const loft of [false, true]) {
        const at = arrivalOf(d) + err;
        expect(JSON.stringify(resolve(over, d, { at, loft, aim: 0, step: false, defend: false }))).toBe(JSON.stringify(resolve(over, d, { at, loft })));
      }
    }
  });
  it('a drag turns the shot', () => {
    const over = getOver(150), d = over.deliveries[0], at = arrivalOf(d);
    const mid = resolve(over, d, { at, loft: false }), right = resolve(over, d, { at, loft: false, aim: 1 }), left = resolve(over, d, { at, loft: false, aim: -1 });
    expect(right.angle - mid.angle).toBeCloseTo(AIM_DEG, 5);
    expect(mid.angle - left.angle).toBeCloseTo(AIM_DEG, 5);
  });
  it('holding still through the ball can never get you out', () => {
    for (const n of sample) for (const d of getOver(n).deliveries) {
      const o = resolve(getOver(n), d, { at: null, loft: false, defend: true });
      expect(o.how).toBe('defended'); expect(o.out).toBe(false); expect(o.runs).toBe(d.noBall ? 1 : 0);
    }
  });
  it('stepping out: miss and you are stumped; against spin you get a wider window', () => {
    const over = getOver(488);
    const d = over.deliveries[0];
    expect(resolve(over, d, { at: arrivalOf(d) + 1, loft: false, step: true }).how).toBe('stumped');
    const spin = { ...d, turn: 0.5, after: 0.8 };
    expect(spinny(spin)).toBe(true);
    const late = over.window * 1.15;
    expect(resolve(over, spin, { at: arrivalOf(spin) + late, loft: false }).how).toMatch(/miss|bowled/);
    expect(resolve(over, spin, { at: arrivalOf(spin) + late, loft: false, step: true }).how).not.toMatch(/miss|bowled|stumped/);
  });
  it('gully moments turn up on about one ordinary over in six, and never change the rest of the over', () => {
    let n = 0;
    for (let local = 1; local <= 1000; local++) {
      const raw = makeRaw(2, local);
      if (raw.moment) n++;
      // made from the over's number (and whether the over already has a rule), the same on every phone
      expect(raw.moment).toBe(momentFor(1000 + local, local, 2, raw.kind, raw.rule));
    }
    expect(n).toBeGreaterThan(100); expect(n).toBeLessThan(260);
    expect(momentFor(5, 5, 1, 'normal')).toBeUndefined();
    expect(MOMENT_FROM.freeHit).toBeLessThan(MOMENT_FROM.oneBounce);
  });
  it('a no-ball gives a run and the free hit after it can never get you out', () => {
    let found: OverDef | null = null;
    for (let id = 1001; id < 2000 && !found; id++) { const o = makeOver(2, id - 1000); if (o.moment === 'freeHit') found = o; }
    expect(found).not.toBeNull();
    const over = found!;
    const k = over.deliveries.findIndex((d) => d.noBall);
    expect(over.deliveries[k + 1].freeHit).toBe(true);
    const nb = resolve(over, over.deliveries[k], { at: null, loft: false });
    expect(nb.out).toBe(false); expect(nb.runs).toBe(1);
    for (const err of [-0.3, -0.05, 0, 0.05, 0.3]) for (const loft of [false, true]) {
      const d = over.deliveries[k + 1];
      expect(resolve(over, d, { at: arrivalOf(d) + err, loft }).out).toBe(false);
    }
  });
  it('every over with a gully moment still passes the checker with plain one-tap play', () => {
    let seen = 0;
    for (let id = 1; id <= 3000; id += 7) {
      const o = getOver(id);
      if (!o.moment) continue;
      seen++;
      expect(check(o).ok).toBe(true);
      const won = playOver(o, o.deliveries.map(() => ({ at: null, loft: false })));
      expect(won.balls).toBeGreaterThan(0);
    }
    expect(seen).toBeGreaterThan(20);
  });
  it('the bowler gives a tell for a quick one and for spin', () => {
    const over = getOver(150);
    expect(tellLine(over, { ...over.deliveries[0], speed: 23, turn: 0 })?.key).toBe('tell_quick');
    expect(tellLine(over, { ...over.deliveries[0], speed: 14, turn: 0.4 })?.key).toBe('tell_spinOff');
    expect(tellLine(over, { ...over.deliveries[0], speed: 14, turn: -0.4 })?.key).toBe('tell_spinLeg');
    expect(tellLine(over, { ...over.deliveries[0], freeHit: true })?.key).toBe('com_freeHit');
  });
  it('every new line is there in all five languages', () => {
    const keys = ['how_stumped', 'how_defended', 'how_oneBounce', 'how_drain', 'moment_oneBounce', 'moment_drain', 'moment_freeHit', 'intro_oneBounce', 'intro_drain', 'intro_freeHit', 'noBall', 'freeHitSaved', 'com_freeHit', 'tell_quick', 'tell_spinOff', 'tell_spinLeg', 'stepping', 'ht_more', 'ht_aim', 'ht_step', 'ht_defend', 'ht_gaps'];
    for (const k of ['stumped', 'defended', 'oneBounce', 'drain']) for (let i = 1; i <= VARIANTS[k]; i++) keys.push(`com_${k}_${i}`);
    for (const k of keys) { expect(T[k], k).toBeTruthy(); expect(T[k].length, k).toBe(5); for (const w of T[k]) expect(w.length, k).toBeGreaterThan(0); }
  });
});
