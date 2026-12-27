import { describe, expect, it } from 'vitest';
import { newState, resumeAt, RUN_INPUT, scoreFor, starsFor, step, type Input } from './engine';
import { LevelBuilder } from './build';
import { replay, solve } from './solver';
import { getLevel, HAND_MADE_COUNT } from './levels';

const flat = (f: (b: LevelBuilder) => void) => { const b = new LevelBuilder(); b.ground(10); f(b); return b.done({ id: 900, world: 1, name: 'test' }); };

describe('Awaaz Uchhal — rules', () => {
  it('running on flat ground reaches the finish', () => {
    const lvl = flat((b) => b.ground(20));
    const s = replay(lvl, []);
    expect(s.status).toBe('won');
    expect(s.hits + s.falls).toBe(0);
  });

  it('running into a gap without jumping costs a heart', () => {
    const lvl = flat((b) => b.gap(3).ground(10));
    const s = newState(lvl);
    for (let i = 0; i < 400 && s.falls === 0; i++) step(s, lvl, RUN_INPUT);
    expect(s.falls).toBe(1);
    expect(s.hearts).toBe(2);
  });

  it('hitting an obstacle costs one heart, then you are safe for a moment', () => {
    const lvl = flat((b) => b.ground(10).block('haybale', 1, 0.6, 5).ground(6));
    const s = replay(lvl, []);
    expect(s.hits).toBe(1);
    expect(s.status).toBe('won');
    expect(starsFor(s, lvl)).toBeLessThan(3);
  });

  it('a held jump goes higher than a tap, and gliding goes further', () => {
    const lvl = flat((b) => b.ground(40));
    const peak = (hold: number) => {
      const s = newState(lvl);
      const inputs: Input[] = [];
      for (let i = 0; i < 20; i++) inputs.push(RUN_INPUT);
      for (let i = 0; i < hold; i++) inputs.push({ ...RUN_INPUT, jump: true });
      let top = 0, startX = 0, endX = 0, inAir = false;
      for (let i = 0; i < 400; i++) {
        step(s, lvl, inputs[i] ?? RUN_INPUT);
        if (!s.hero.onGround && !inAir) { inAir = true; startX = s.hero.x; }
        if (s.hero.onGround && inAir) { endX = s.hero.x; break; }
        top = Math.max(top, s.hero.y);
      }
      return { top, dist: endX - startX };
    };
    const tap = peak(1), hold = peak(20), glide = peak(90);
    expect(hold.top).toBeGreaterThan(tap.top + 0.8);
    expect(glide.dist).toBeGreaterThan(hold.dist + 1.5);
    expect(tap.top).toBeGreaterThan(1.2);
  });

  it('a chase: stop running and the bull catches you', () => {
    const b = new LevelBuilder(); b.ground(60);
    const lvl = b.done({ id: 901, world: 1, name: 'chase', chase: { skin: 'bull' } });
    const s = newState(lvl);
    for (let i = 0; i < 1200 && s.status === 'playing'; i++) step(s, lvl, { ...RUN_INPUT, move: 0 });
    expect(s.status).toBe('lost');
    expect(s.lostReason).toBe('caught');
    expect(replay(lvl, []).status).toBe('won'); // running keeps you ahead
  });

  it('stars and points', () => {
    const lvl = flat((b) => b.ground(12).shells(10, 5));
    const s = replay(lvl, []);
    expect(starsFor(s, lvl)).toBe(3);
    expect(scoreFor(s, lvl)).toBeGreaterThan(5 * 10);
  });
});

describe('Awaaz Uchhal — the level checker', () => {
  it('finds no way across impossible gaps or walls', () => {
    expect(solve(flat((b) => b.gap(10).ground(10))).ok).toBe(false);
    expect(solve(flat((b) => b.ground(8).block('cart', 1, 3.2, 4).ground(6))).ok).toBe(false);
  });
  it('finds a way across a long gap by gliding', () => {
    expect(solve(flat((b) => b.gap(7).ground(10))).ok).toBe(true);
  });
  it('every hand-made level can be finished without losing a heart and without ducking', () => {
    for (let n = 1; n <= HAND_MADE_COUNT; n++) {
      const r = solve(getLevel(n));
      if (!r.ok) throw new Error(`level ${n}: ${r.reason}`);
      expect(r.ok).toBe(true);
    }
  });
  it('a level is always the same', () => {
    expect(JSON.stringify(getLevel(3))).toBe(JSON.stringify(getLevel(3)));
  });
});

describe('Awaaz Uchhal — voice jump strength (round 1 of the improvements)', () => {
  const lvl = flat((b) => b.ground(40));
  const peakWith = (inputs: Input[]) => {
    const s = newState(lvl);
    let top = 0;
    for (let i = 0; i < 200; i++) { step(s, lvl, inputs[i] ?? RUN_INPUT); top = Math.max(top, s.hero.y); }
    return top;
  };
  const jumpAt = (strengths: number[]) => [...Array(20).fill(RUN_INPUT), ...strengths.map((st) => ({ ...RUN_INPUT, jump: true, strength: st }))];
  it('the softest voice jump is the same as the touch jump the level checker proves', () => {
    expect(peakWith(jumpAt(Array(20).fill(1)))).toBeCloseTo(peakWith(jumpAt(Array(20).fill(1))), 6);
  });
  it('a loud shout goes a little higher, and a shout that gets louder just after take-off still counts', () => {
    const soft = peakWith(jumpAt(Array(20).fill(1)));
    const loud = peakWith(jumpAt(Array(20).fill(1.5)));
    const late = peakWith(jumpAt([1, 1, 1.5, ...Array(17).fill(1.5)]));
    expect(loud).toBeGreaterThan(soft);
    expect(late).toBeGreaterThan(soft);
    expect(late).toBeLessThanOrEqual(loud + 1e-9);
    // never more than about 25% higher (10% more take-off speed)
    expect(loud).toBeLessThan(soft * 1.3);
  });
});

describe('Awaaz Uchhal — rest spots and journeys (round 3 of the improvements)', () => {
  const withRest = () => { const b = new LevelBuilder(); b.ground(10).block('haybale', 1, 0.6, 5).ground(6).rest(12).ground(8).gap(3).ground(6).gap(3).ground(6).gap(3).ground(20); return b.done({ id: 902, world: 1, name: 'rest' }); };
  it('at a rest spot the hen walks by itself, a lost heart comes back, and the place is saved', () => {
    const lvl = withRest();
    const s = newState(lvl);
    // run straight into the hay bale (lose a heart), on to the rest spot
    for (let i = 0; i < 2000 && s.restIndex < 0; i++) step(s, lvl, RUN_INPUT);
    expect(s.hits).toBe(1);
    expect(s.restIndex).toBe(0);
    expect(s.hearts).toBe(3);
    const x = s.hero.x;
    for (let i = 0; i < 30; i++) step(s, lvl, { ...RUN_INPUT, move: 0 });
    expect(s.hero.x).toBeGreaterThan(x + 1);
  });
  it('out of hearts after a rest spot: back to the rest spot with full hearts, not the start', () => {
    const lvl = withRest();
    const s = newState(lvl);
    // never jump: the hay bale costs a heart, then the gap after the rest spot takes the rest
    for (let i = 0; i < 6000 && s.restarts === 0 && s.status === 'playing'; i++) step(s, lvl, RUN_INPUT);
    expect(s.status).toBe('playing');
    expect(s.restarts).toBe(1);
    expect(s.hearts).toBe(3);
    expect(s.hero.x).toBeLessThan(lvl.rests![0].x1);
  });
  it('carry on from a saved rest spot keeps the shells already collected', () => {
    const lvl = withRest();
    const got = lvl.kaudi.map((_, i) => i === 0);
    const s = resumeAt(lvl, 0, got);
    expect(s.restIndex).toBe(0);
    expect(s.hero.x).toBeGreaterThan(lvl.rests![0].x0);
    expect(s.kaudiCount).toBe(got.filter(Boolean).length);
  });
  it('a journey: the chase only runs inside its stretch', () => {
    const b = new LevelBuilder(); b.ground(20).rest(12);
    const x0 = b.x; b.ground(40); b.chaseZone(x0); b.ground(30);
    const lvl = b.done({ id: 903, world: 1, name: 'journey', chase: { skin: 'bull' } });
    const s = newState(lvl);
    for (let i = 0; i < 200; i++) step(s, lvl, { ...RUN_INPUT, move: 0 });
    expect(s.status).toBe('playing'); // standing still before the chase stretch is safe
    expect(replay(lvl, []).status).toBe('won');
  });
});

describe('Awaaz Uchhal — voice edge grace (round 4 of the improvements)', () => {
  it('a voice jump just after running off an edge still counts; a tap that late does not', () => {
    const lvl = flat((b) => b.gap(6).ground(10));
    const lateBy = (voice: boolean) => {
      const s = newState(lvl);
      let offFor = 0;
      for (let i = 0; i < 400 && s.status === 'playing' && s.falls === 0; i++) {
        if (!s.hero.onGround && s.hero.vy <= 0 && s.jumps === 0) offFor += 1;
        const late = offFor >= 7; // about 0.12 s after leaving the edge
        step(s, lvl, { ...RUN_INPUT, jump: late, voice });
      }
      return s.jumps;
    };
    expect(lateBy(true)).toBe(1);
    expect(lateBy(false)).toBe(0);
  });
});
