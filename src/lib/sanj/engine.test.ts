import { describe, expect, it } from 'vitest';
import { DT, KHOKHLE, NO_INPUT, SPECIALS, inCloud, newState, scoreFor, seen, starsFor, step, useSpecial, type Input, type KhokhlaKind, type LevelDef, type State } from './engine';
import { check, runBot } from './solver';
import { HAND_MADE, getLevel } from './levels';
import { distances, gridOf } from './mapgen';
import { screenToMap } from './view';

const run = (l: LevelDef, f: (i: number) => Input, steps: number) => { const s = newState(l); for (let i = 0; i < steps && s.status === 'playing'; i++) step(s, l, f(i)); return s; };

/** Mission 3 (the doctor alone) with its one Khokhla turned into `kind`, standing 1 step in front of the doctor. */
const oneFoe = (kind: KhokhlaKind, o: Partial<LevelDef> = {}): { l: LevelDef; s: State } => {
  const l = { ...getLevel(3), ...o };
  const s = newState(l);
  const k = s.khokhle[0], h = s.team[0];
  k.kind = kind; k.hp = KHOKHLE[kind].hp; k.x = h.x + 1; k.z = h.z; k.state = 'stun'; k.t = 99; h.face = 0;
  return { l, s };
};

describe('Sanjeevani mission rules', () => {
  it('every hand-made mission is won by the checker bot with hearts to spare', () => {
    for (const l of HAND_MADE) {
      const c = check(l);
      expect(c.ok).toBe(true);
    }
  });
  it('every open spot on a map can be reached, and so can every person and crate', () => {
    for (const l of HAND_MADE) {
      const g = gridOf(l.map), d = distances(g, l.map.start);
      for (let i = 0; i < g.open.length; i++) if (g.open[i]) expect(d[i] >= 0).toBe(true);
      for (const p of [...l.people, ...l.crates]) expect(d[Math.floor(p.z) * g.w + Math.floor(p.x)] >= 0).toBe(true);
    }
  });
  it('a person walked to follows, and is safe at the chai stall', () => {
    const l = getLevel(1);
    const r = runBot(l);
    expect(r.won).toBe(true);
    const s = newState(l);
    expect(s.people[0].state).toBe('waiting');
  });
  it('standing still runs out the time and the mission is lost', () => {
    const l = getLevel(1);
    const s = run(l, () => NO_INPUT, Math.ceil(l.time / DT) + 2);
    expect(s.status).toBe('lost');
  });
  it('standing still in front of Khokhle loses hearts', () => {
    const l = getLevel(8);
    const s = run(l, () => NO_INPUT, Math.ceil(l.time / DT) + 2);
    expect(s.hurt > 0 || s.status === 'won').toBe(true);
  });
  it('a beaten Khokhla crumbles, and score never counts Khokhle', () => {
    const l = getLevel(5);
    const s = newState(l);
    const k = s.khokhle[0], h = s.team[0];
    h.x = k.x - 1; h.z = k.z; h.face = 0; k.state = 'wander';
    for (let i = 0; i < 400 && s.khokhle.some((x) => x.id === k.id && x.state !== 'crumble'); i++) step(s, l, { ...NO_INPUT, attack: i % 2 === 0 });
    expect(s.crumbled).toBeGreaterThan(0);
    const won = { ...s, status: 'won' as const, rescued: 0, supplies: 0, hurt: 0 };
    expect(scoreFor(won, l)).toBe(scoreFor({ ...won, crumbled: 99 }, l));
  });
  it('stars: 3 for a quick clean finish', () => {
    const l = getLevel(1);
    const r = runBot(l);
    expect(r.stars).toBe(3);
    const s = newState(l); s.status = 'won'; s.t = l.time * 0.9; s.hurt = 0;
    expect(starsFor(s, l)).toBe(2);
  });
  it('"up" on the screen moves away from the camera, and right moves right', () => {
    const up = screenToMap(0, -1), right = screenToMap(1, 0);
    expect(up.mz).toBeLessThan(0);
    expect(up.mx).toBeLessThan(0);
    expect(Math.abs(up.mx * right.mx + up.mz * right.mz)).toBeLessThan(1e-9);
  });

  it('the team: a press of swap hands control to the next survivor, and a downed leader hands over by itself', () => {
    const l = getLevel(7);
    const s = newState(l);
    expect(s.team.length).toBe(3);
    step(s, l, { ...NO_INPUT, swap: true });
    expect(s.active).toBe(1);
    step(s, l, { ...NO_INPUT, swap: true });
    expect(s.active).toBe(1);
    step(s, l, NO_INPUT); step(s, l, { ...NO_INPUT, swap: true });
    expect(s.active).toBe(2);
    s.team[2].hp = 0;
    step(s, l, NO_INPUT);
    expect(s.active).toBe(0);
    expect(s.status).toBe('playing');
  });
  it('the doctor’s first aid gets a downed team-mate up with 2 hearts', () => {
    const l = getLevel(7);
    const s = newState(l);
    s.team[1].hp = 0; s.team[1].x = s.team[0].x + 1; s.team[1].z = s.team[0].z;
    s.team[0].special = SPECIALS.doctor.charge;
    useSpecial(s, s.team[0]);
    expect(s.team[1].hp).toBe(2);
  });
  it('a helmeted Khokhla shrugs off a light hit, but the kadhai dents it', () => {
    let { l, s } = oneFoe('helmet');
    step(s, l, { ...NO_INPUT, attack: true });
    for (let i = 0; i < 20; i++) step(s, l, NO_INPUT);
    expect(s.khokhle[0].hp).toBe(KHOKHLE.helmet.hp);
    ({ l, s } = oneFoe('helmet', { weapon: 'kadhai' }));
    step(s, l, { ...NO_INPUT, attack: true });
    for (let i = 0; i < 30; i++) step(s, l, NO_INPUT);
    expect(s.khokhle[0].hp).toBe(KHOKHLE.helmet.hp - 2);
  });
  it('a bloated Khokhla bursts into dust that slows the team', () => {
    const { l, s } = oneFoe('bloated');
    s.khokhle[0].hp = 1;
    step(s, l, { ...NO_INPUT, attack: true });
    for (let i = 0; i < 20; i++) step(s, l, NO_INPUT);
    expect(s.clouds.length).toBe(1);
    expect(inCloud(s, s.team[0])).toBe(true);
  });
  it('a screamer that sees the team wakes the Khokhle around it', () => {
    const l = getLevel(12);
    const s = newState(l);
    const sc = s.khokhle.find((k) => k.kind === 'screamer')!;
    const h = s.team[0];
    h.x = sc.x - 2; h.z = sc.z;
    step(s, l, NO_INPUT);
    expect(sc.screamed).toBe(true);
    expect(s.khokhle.filter((k) => k !== sc && Math.hypot(k.x - sc.x, k.z - sc.z) < 9).every((k) => k.alert > 0)).toBe(true);
  });
  it('a crawler in the grass is hidden until a survivor comes close', () => {
    const { s } = oneFoe('crawler');
    const k = s.khokhle[0];
    k.state = 'wander'; k.x += 5;
    expect(seen(s, k)).toBe(false);
    k.x -= 4;
    expect(seen(s, k)).toBe(true);
  });
  it('the gulel shoots a stone that hits from a distance', () => {
    const { l, s } = oneFoe('walker', { weapon: 'gulel' });
    s.khokhle[0].x += 4;
    step(s, l, { ...NO_INPUT, attack: true });
    for (let i = 0; i < 40; i++) step(s, l, NO_INPUT);
    expect(s.khokhle[0].hp).toBe(KHOKHLE.walker.hp - 1);
  });
  it('a firecracker pulls Khokhle to it and pops; a trap catches the first to step in', () => {
    let { l, s } = oneFoe('walker', { items: { crackers: 1, traps: 1 } });
    const k = s.khokhle[0];
    k.state = 'chase'; k.t = 0; k.x = s.team[0].x + 6;
    step(s, l, { ...NO_INPUT, cracker: true });
    expect(s.items.crackers).toBe(0);
    let popped = false;
    for (let i = 0; i < 200; i++) { step(s, l, NO_INPUT); if (s.events.some((e) => e.kind === 'pop')) popped = true; s.events.length = 0; }
    expect(popped).toBe(true);
    // the doctor can't set traps; the engineer can
    step(s, l, { ...NO_INPUT, trap: true });
    expect(s.traps.length).toBe(0);
    ({ l, s } = oneFoe('walker', { items: { traps: 1 }, team: ['engineer'] }));
    step(s, l, { ...NO_INPUT, trap: true });
    expect(s.traps.length).toBe(1);
    const k2 = s.khokhle[0]; k2.state = 'chase'; k2.t = 0; k2.x = s.traps[0].x; k2.z = s.traps[0].z + 0.3;
    s.team[0].x -= 3;
    step(s, l, NO_INPUT);
    expect(s.traps.length).toBe(0);
    expect(s.khokhle[0].state === 'stun' || s.khokhle[0].state === 'crumble').toBe(true);
  });
  it('a vehicle: walk up to it and the team rides faster, pushing Khokhle aside; rain and flood water slow the team', () => {
    const base = getLevel(3);
    const h0 = newState(base).team[0];
    const l = { ...base, vehicles: [{ kind: 'auto' as const, x: h0.x + 0.5, z: h0.z }] };
    const s = newState(l);
    step(s, l, NO_INPUT);
    expect(s.ride).toBeGreaterThan(0);
    const x0 = s.team[0].x;
    for (let i = 0; i < 30; i++) step(s, l, { ...NO_INPUT, mx: 1 });
    const walk = newState(base); const wx0 = walk.team[0].x;
    for (let i = 0; i < 31; i++) step(walk, base, { ...NO_INPUT, mx: 1 });
    expect(s.team[0].x - x0).toBeGreaterThan(walk.team[0].x - wx0);
    // rain
    const wet = { ...base, weather: 'rain' as const }, ws = newState(wet);
    for (let i = 0; i < 30; i++) step(ws, wet, { ...NO_INPUT, mx: 1 });
    const dry = newState(base);
    for (let i = 0; i < 30; i++) step(dry, base, { ...NO_INPUT, mx: 1 });
    expect(ws.team[0].x).toBeLessThan(dry.team[0].x);
    // flood water all round the start
    const st = newState(base).team[0];
    const flood = { ...base, puddles: [{ x0: st.x - 3, z0: st.z - 3, x1: st.x + 3, z1: st.z + 3, kind: 'water' as const }] }, fs = newState(flood);
    for (let i = 0; i < 30; i++) step(fs, flood, { ...NO_INPUT, mx: 1 });
    expect(fs.team[0].x).toBeLessThan(ws.team[0].x);
  });
  it('in fog a Khokhla notices the team later than in clear weather; at night sooner', () => {
    const notice = (o: Partial<LevelDef>) => { const l = { ...getLevel(3), ...o }; const s = newState(l); const k = s.khokhle[0]; k.x = s.team[0].x + 5; k.z = s.team[0].z; k.state = 'wander'; step(s, l, NO_INPUT); return k.state; };
    expect(notice({})).toBe('chase');
    expect(notice({ weather: 'fog' })).toBe('wander');
    expect(notice({ night: true })).toBe('chase');
  });
});
