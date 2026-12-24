/**
 * Dharmakshetra — the level checker's bot. It plays a level the way a good
 * player would, with only the starting weapon: it rolls away from a foe that
 * is about to strike, walks up to the nearest foe and swings, strikes a
 * shield bearer while he gets his breath back (or with the big third hit),
 * and uses the special move when several foes are close. A level passes
 * when the bot wins it with a heart or more to spare.
 */
import { DT, HERO_R, newState, step, weaponOf, type Foe, type Input, type LevelDef, type State } from './engine';

const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export function botInput(s: State, l: LevelDef): Input {
  const h = s.hero, W = weaponOf(l, s);
  const foes = s.foes.filter((f) => f.state !== 'kneel');
  const inp: Input = { mx: 0, mz: 0, attack: false, dodge: false, special: false };
  if (!foes.length) return s.goal ? { ...inp, mx: Math.cos(Math.atan2(s.goal.z - h.z, s.goal.x - h.x)), mz: Math.sin(Math.atan2(s.goal.z - h.z, s.goal.x - h.x)) } : inp;
  const dist = (f: Foe) => Math.hypot(f.x - h.x, f.z - h.z);
  // danger: a practice arrow about to hit
  const arrow = s.foeArrows.find((a) => {
    const sp = Math.hypot(a.vx, a.vz) || 1, ux = a.vx / sp, uz = a.vz / sp;
    const rx = h.x - a.x, rz = h.z - a.z, along = rx * ux + rz * uz, off = Math.abs(rx * uz - rz * ux);
    return along > 0 && along < sp * 0.3 && off < HERO_R + 0.3;
  });
  if (arrow && h.dodgeCd === 0 && h.dodge === 0) {
    // roll across its path, towards the middle
    const a1 = Math.atan2(arrow.vz, arrow.vx) + Math.PI / 2, a2 = a1 + Math.PI;
    const toMid = Math.atan2(-h.z, -h.x);
    const a = Math.abs(angDiff(a1, toMid)) < Math.abs(angDiff(a2, toMid)) ? a1 : a2;
    return { ...inp, mx: Math.cos(a), mz: Math.sin(a), dodge: !s.prev.dodge };
  }
  // danger: a chariot lined up on us, about to charge or charging
  const cart = foes.find((f) => {
    const d = s.defs[f.kind]; if (!d.charge) return false;
    const toMe = Math.atan2(h.z - f.z, h.x - f.x), lined = Math.abs(angDiff(toMe, f.face)) < 0.35;
    return lined && ((f.state === 'windup' && f.t > d.windup - 0.3) || (f.state === 'strike' && dist(f) < 4));
  });
  if (cart) {
    const a1 = cart.face + Math.PI / 2, a2 = cart.face - Math.PI / 2, toMid = Math.atan2(-h.z, -h.x);
    const a = Math.abs(angDiff(a1, toMid)) < Math.abs(angDiff(a2, toMid)) ? a1 : a2;
    return { ...inp, mx: Math.cos(a), mz: Math.sin(a), dodge: h.dodgeCd === 0 && h.dodge === 0 && !s.prev.dodge };
  }
  // danger: a foe winding up close, about to strike
  const danger = foes.find((f) => { const d = s.defs[f.kind]; return !d.ranged && !d.charge && f.state === 'windup' && f.t > d.windup * (h.foresight > 0 ? 1.8 : 1) - 0.28 && dist(f) < d.reach + d.r + 0.9; });
  if (danger && h.dodgeCd === 0 && h.dodge === 0) {
    const away = Math.atan2(h.z - danger.z, h.x - danger.x);
    // roll away, bending towards the middle of the arena so as not to be cornered
    const toMid = Math.atan2(-h.z, -h.x), r = Math.hypot(h.x, h.z) / l.arenaR;
    const a = away + angDiff(toMid, away) * Math.min(0.7, r);
    return { ...inp, mx: Math.cos(a), mz: Math.sin(a), dodge: !s.prev.dodge };
  }
  if (danger) {
    // no roll left: step back out of reach
    const away = Math.atan2(h.z - danger.z, h.x - danger.x);
    return { ...inp, mx: Math.cos(away), mz: Math.sin(away) };
  }
  // reach the flag: run for it, swerving round sentries, fighting only what comes close
  if (s.goal) {
    const fighters = foes.filter((f) => s.defs[f.kind].speed > 0 && dist(f) < 2.2);
    if (!fighters.length) {
      let a = Math.atan2(s.goal.z - h.z, s.goal.x - h.x);
      for (const f of foes) if (f.kind === 'sentry') {
        const fd = dist(f), fa = Math.atan2(f.z - h.z, f.x - h.x);
        if (fd < 5.5 && Math.abs(angDiff(fa, a)) < 0.9) a += angDiff(a, fa) > 0 ? 0.9 : -0.9;
      }
      return { ...inp, mx: Math.cos(a), mz: Math.sin(a) };
    }
  }
  if (W.bow) return bowInput(s, l, foes, inp);
  // special move when three or more foes are close
  const close = foes.filter((f) => dist(f) <= Math.max(W.special.r, 3)).length;
  const fighting = foes.some((f) => s.defs[f.kind].speed > 0 && dist(f) < 4);
  const useSpecial = h.special >= W.special.charge && (
    W.special.heal ? (h.hp <= 3 || close >= 3) && fighting
    : W.special.foresight ? fighting
    : W.special.dash ? foes.some((f) => dist(f) < 5)
    : close >= 3);
  if (useSpecial) return { ...inp, special: !s.prev.special };
  // the nearest foe (a chariot is struck while it gets its breath back after a charge; archers are chased down first)
  const cost = (f: Foe) => dist(f) + (s.camp > 0 ? Math.hypot(f.x, f.z) * 1.2 : 0) - (s.defs[f.kind].ranged ? 2.5 : 0) + (s.defs[f.kind].charge && f.state !== 'recover' && f.state !== 'stun' ? 4 : 0);
  const target = foes.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const d = dist(target), def = s.defs[target.kind];
  const toT = Math.atan2(target.z - h.z, target.x - h.x);
  const wantReach = W.reach + def.r - 0.25;
  if (def.blocks && target.state !== 'recover' && target.state !== 'stun') {
    // a shield in front: swing anyway when the next swing will be the big one; otherwise bait a strike, staying just out of reach
    const bigNext = h.comboT > 0 && h.combo === 2;
    if (bigNext && d <= W.big.reach + def.r - 0.2) return { ...inp, attack: !s.prev.attack && h.cd === 0 };
    if (d <= wantReach && h.cd === 0 && h.comboT > 0) return { ...inp, attack: !s.prev.attack };
    if (d < def.reach + 0.6) return { ...inp, mx: -Math.cos(toT), mz: -Math.sin(toT) };
    if (d > def.reach + 1.1) return { ...inp, mx: Math.cos(toT), mz: Math.sin(toT) };
    return { ...inp, attack: !s.prev.attack && h.cd === 0 };
  }
  if (d > wantReach) return { ...inp, mx: Math.cos(toT), mz: Math.sin(toT) };
  return { ...inp, attack: !s.prev.attack && h.cd === 0 };
}

/** Arjuna: keep away from swords, draw fully, shoot the nearest foe; push away anyone who gets close. */
function bowInput(s: State, l: LevelDef, foes: Foe[], inp: Input): Input {
  const h = s.hero, W = weaponOf(l, s), bow = W.bow!;
  const dist = (f: Foe) => Math.hypot(f.x - h.x, f.z - h.z);
  const fighters = foes.filter((f) => s.defs[f.kind].speed > 0);
  const near = fighters.length ? fighters.reduce((a, b) => (dist(b) < dist(a) ? b : a)) : null;
  const nd = near ? dist(near) : Infinity;
  // a foe right next to us: a quick push with the bow
  if (near && nd < W.reach + s.defs[near.kind].r) return { ...inp, attack: !s.prev.attack && h.cd === 0 };
  // fan of arrows when it is charged and a foe is in range
  if (h.special >= W.special.charge && foes.some((f) => dist(f) < bow.range * 0.8)) return { ...inp, special: !s.prev.special };
  // step back from a foe who is coming close, towards the middle when near the edge
  let mx = 0, mz = 0;
  if (near && nd < 4) {
    const away = Math.atan2(h.z - near.z, h.x - near.x), toMid = Math.atan2(-h.z, -h.x), r = Math.hypot(h.x, h.z) / l.arenaR;
    const a = away + angDiff(toMid, away) * Math.min(0.85, r * 1.1);
    mx = Math.cos(a); mz = Math.sin(a);
  }
  // draw until full, then let go for one step
  const full = h.drawT >= bow.draw;
  return { ...inp, mx, mz, attack: !full && h.cd === 0 };
}

export interface BotRun { won: boolean; hearts: number; time: number; stars: number; inputs: Input[] }
/** Plays the whole level with the bot. */
export function runBot(l: LevelDef, keepInputs = false): BotRun {
  const s = newState(l);
  const inputs: Input[] = [];
  const max = Math.ceil(l.time / DT) + 5;
  for (let i = 0; i < max && s.status === 'playing'; i++) {
    const inp = botInput(s, l);
    if (keepInputs) inputs.push(inp);
    step(s, l, inp);
    s.events.length = 0;
  }
  const stars = s.status === 'won' ? (1 + (s.hurt <= 1 ? 1 : 0) + (s.t <= l.time * 0.6 ? 1 : 0)) : 0;
  return { won: s.status === 'won', hearts: s.hero.hp, time: s.t, stars, inputs };
}

/** A level passes when the bot wins with at least 2 hearts left (so a person has room for mistakes). */
export function check(l: LevelDef): { ok: boolean; reason?: string; run: BotRun } {
  const run = runBot(l);
  if (!run.won) return { ok: false, reason: 'bot lost', run };
  if (run.hearts < 2) return { ok: false, reason: `only ${run.hearts} heart(s) left`, run };
  if (l.goal !== 'survive' && run.time > l.time * 0.85) return { ok: false, reason: 'too close to the time limit', run };
  return { ok: true, run };
}
