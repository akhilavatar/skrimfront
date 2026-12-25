import { describe, expect, it } from 'vitest';
import { carefulInputs, replay, type PlateDef } from './sim';
import { getPlate } from './levels';
import { bend, Jiggle, SlowMo, Spring } from '../soft/spring';

const mk = (kinds: PlateDef['dishes'][number]['kind'][], o: Partial<PlateDef> = {}): PlateDef => ({
  ...getPlate(1), dishes: kinds.map((kind, i) => ({ kind, at: 1.5 + i * 1.3 })), goal: { kind: 'count', n: 1 }, ...o,
});

describe('Shaadi Plate Stack food feel', () => {
  it('papad cracks flat when something heavy lands on it', () => {
    const p = mk(['papad', 'biryani'], { goal: { kind: 'count', n: 2 } });
    const { state } = carefulInputs(p);
    expect(state.log.some((e) => e.what === 'crack')).toBe(true);
    expect(state.stack[0].h).toBeLessThan(0.6);
  });
  it('a light dish on papad does not crack it', () => {
    const { state } = carefulInputs(mk(['papad', 'roti'], { goal: { kind: 'count', n: 2 } }));
    expect(state.log.some((e) => e.what === 'crack')).toBe(false);
  });
  it('round food on top rolls off a leaning tower nobody balances', () => {
    const p = mk(['rice', 'roti', 'gulab'], { goal: { kind: 'count', n: 3 }, walk: { length: 1_500, speed: 140, bumps: [{ at: 50, push: 0.9, who: 'kid' }, { at: 300, push: 0.9, who: 'kid' }] } });
    const { inputs } = carefulInputs(p);
    const st = replay(p, inputs.filter((i) => i.a === 'd'));
    expect(st.log.some((e) => e.what === 'roll' || e.what === 'spill')).toBe(true);
  });
  it('jalebi underneath stops a gulab jamun rolling', () => {
    const { state } = carefulInputs(mk(['jalebi', 'gulab'], { goal: { kind: 'count', n: 2 } }));
    expect(state.stack[1]?.roll).toBe(0);
  });
  it('springs wobble back to rest', () => {
    const s = new Spring();
    s.kick(5);
    for (let i = 0; i < 120; i++) s.step(1 / 60);
    expect(Math.abs(s.x)).toBeLessThan(0.01);
    const j = new Jiggle(1.2); j.hit(1); j.step(1 / 60);
    const [a, b] = j.scale();
    expect(a).toBeGreaterThan(1); expect(b).toBeLessThan(1);
    expect(bend(1, 0.3, 10)).toBeGreaterThan(bend(0.5, 0.3, 10));
    const m = new SlowMo(); m.start(0, 1, 0.3);
    expect(m.rate(0.2)).toBeCloseTo(0.3); expect(m.rate(2)).toBe(1);
  });
});
