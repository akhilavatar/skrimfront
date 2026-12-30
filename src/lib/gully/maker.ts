/**
 * Gully Cricket Super Over — the over maker. Every over after the hand-made
 * ones is made here from its number, the same way on every phone: who
 * bowls, the ball, the six deliveries, the windows, the fielders, the things
 * in the lane and any special rule or gully moment. The target comes from the
 * over checker: it is a share of the runs you can be sure of with good
 * timing, so every over can be won. Every 10th over is a challenge, every
 * 100th a boss bowler, and over 1,000 the gully final.
 */
import { rng, hash } from './rng';
import { bowl, bowlerNamed, BOWLERS, type Bowler } from './bowlers';
import { check, humanRuns, humanWinRate, safeTotal, targetForRate } from './checker';
import type { Fielder, LaneObject, LaneWindow, Moment, OverDef, OverKind, Rule } from './sim';
import { SEED_SKIPS } from './seedSkips';

export const GULLY_SIZE = 1000;

/** The boss bowler of each hundred overs, and the final's. Made-up grown-ups of the lane. */
export const BOSSES = ['Tufaan Bhaiya', 'Rocket Didi', 'Googly Uncle', 'Thunder Dada', 'Chakri Chacha', 'Bijli Bua', 'Gola Masterji', 'Lattoo Mama', 'Pehelwan Bhaiya', 'Sultan Chacha'];
export const FINAL_BOWLER = 'Captain Didi';
const BOSS_STYLE: Bowler['style'][] = ['fast', 'spin', 'spin', 'fast', 'wobble', 'fast', 'medium', 'spin', 'fast', 'medium'];
export function bossOf(name: string): Bowler | null {
  const i = BOSSES.indexOf(name);
  if (i >= 0) return { name, style: BOSS_STYLE[i], ball: (['tape', 'tennis', 'rubber', 'tape', 'plastic'] as const)[i % 5], emoji: '👑' };
  if (name === FINAL_BOWLER) return { name, style: 'fast', ball: 'tape', emoji: '🏆' };
  return null;
}
/** Any bowler by name, kid or boss. */
export const anyBowler = (name: string): Bowler => bossOf(name) ?? bowlerNamed(name);

const NAMES = ['Munni', 'Golu', 'Raju', 'Pinky', 'Chotu', 'Dolly', 'Bittu', 'Sweety', 'Monu', 'Laddoo'];

export function kindOf(local: number): OverKind {
  return local === GULLY_SIZE ? 'finale' : local % 100 === 0 ? 'boss' : local % 10 === 0 ? 'challenge' : 'normal';
}

/** When each thing first turns up in a gully (by over number inside the gully). */
export const OBJECT_FROM: Record<LaneObject['kind'], number> = { scooter: 15, cow: 40, line: 80, stall: 150, well: 250, puddle: 1 };
export const RULE_FROM: Record<Rule, number> = { boundaries: 30, lastMan: 60, onlySixes: 120, auntyWindow: 200 };

function makeObject(kind: LaneObject['kind'], r: () => number, half: number, end: number): LaneObject {
  const side = r() < 0.5 ? -1 : 1;
  switch (kind) {
    case 'scooter': return { kind, x: side * (half - 0.6), y: 6 + r() * (end - 12), w: 0.7, d: 1.8, h: 1.1 };
    case 'cow': return { kind, x: (r() * 2 - 1) * (half - 1.4), y: end - 2.2, w: 2.0, d: 1.0, h: 1.4 };
    case 'stall': return { kind, x: side * (half - 0.8), y: 10 + r() * (end - 16), w: 1.2, d: 2.4, h: 1.0 };
    case 'well': return { kind, x: side * (half - 1.4), y: 9 + r() * 8, w: 1.6, d: 1.6, h: 0.8 };
    case 'line': return { kind, x: 0, y: 7 + r() * 8, w: half * 2, d: 0.1, h: 2.6 + r() * 0.5 };
    case 'puddle': return { kind, x: (r() * 2 - 1) * (half - 1.2), y: 6 + r() * (end - 12), w: 1.6, d: 1.2, h: 0.02 };
  }
}

/**
 * What makes each gully its own place: the lane's width and length (added
 * to the usual), the wall heights, how far a ball rolls, how many windows,
 * and which things can turn up in the lane.
 */
export interface Shape { dw: number; de: number; sideH?: number; endH?: number; ground?: number; dwin: number; objects: LaneObject['kind'][]; wet?: boolean }
export const SHAPES: Record<number, Shape> = {
  // 1 housing society lane: the usual
  1: { dw: 0, de: 0, dwin: 0, objects: ['scooter', 'cow', 'line', 'stall', 'well'] },
  // 2 chawl courtyard: short and narrow, two floors of windows all round
  2: { dw: -0.8, de: -3, sideH: 3.8, endH: 3.4, dwin: 3, objects: ['scooter', 'line', 'stall'] },
  // 3 village ground: wide, low mud walls, a haystack at the end, rough ground
  3: { dw: 2.5, de: -1, sideH: 2.4, endH: 2.6, ground: 0.96, dwin: -2, objects: ['cow', 'well', 'line', 'stall'] },
  // 4 building terrace: low parapets (over the edge is out), no windows, smooth floor
  4: { dw: -0.5, de: -2, sideH: 1.1, endH: 2.6, ground: 1.05, dwin: -99, objects: ['line'] },
  // 5 beach at evening: wide, soft sand slows the ball (lofted shots matter), a fishing boat at the end
  5: { dw: 3, de: -2, sideH: 2.0, endH: 2.4, ground: 0.86, dwin: -3, objects: ['stall'] },
  // 6 railway colony ground: a little wider, a wire fence and the quarters' windows
  6: { dw: 1, de: -2, sideH: 2.6, endH: 3, dwin: 0, objects: ['scooter', 'line', 'stall'] },
  // 7 monsoon lane: puddles stop the ball dead, and the wet ball skids on fast
  7: { dw: -0.3, de: -1, ground: 0.92, dwin: 1, objects: ['puddle', 'scooter', 'line'], wet: true },
  // 8 hill town slope: uphill, so the ball rolls less; the house at the top looks taller
  8: { dw: 0, de: -2, sideH: 3, endH: 3.5, ground: 0.92, dwin: 0, objects: ['scooter', 'line', 'stall'] },
  // 9 school ground after hours: wide, boundary walls, the tall school building at the end
  9: { dw: 2, de: -1, sideH: 2.4, endH: 3.8, dwin: 2, objects: ['stall', 'scooter'] },
  // 10 festival night ground: windows everywhere, strings of lights across, the tightest timing: the hardest
  10: { dw: 0.6, de: -1, sideH: 3.4, endH: 3.2, dwin: 2, objects: ['line', 'stall', 'scooter', 'cow'] },
};
export const shapeOf = (g: number): Shape => SHAPES[g] ?? SHAPES[1];

/** Gully-wide settings that get harder through the gully (and, later, from gully to gully). */
export function difficulty(gully: number, local: number) {
  const p = (local - 1) / (GULLY_SIZE - 1); // 0 … 1 through the gully
  const g = (gully - 1) / 9;               // 0 … 1 across the gullies
  return {
    hard: Math.min(1, p * 0.8 + g * 0.35),
    // timing never gets so tight that boundaries can't be hit with good timing; later overs get harder through targets, lanes and windows
    window: Math.max(0.17, 0.25 - p * 0.04 - g * 0.035),
    width: 8 - p * 0.6 - g * 0.6,
    end: 26 + Math.round(p * 2 + g * 2),
    ratio: 0.32 + p * 0.33 + g * 0.12,
  };
}

/** When each gully moment first turns up in gully 1 (from gully 2 on, all of them can). */
export const MOMENT_FROM: Record<Moment, number> = { freeHit: 12, drain: 25, oneBounce: 45 };
/** About one ordinary over in six gets a gully moment. */
export function momentFor(id: number, local: number, gully: number, kind: OverKind, rule?: Rule): Moment | undefined {
  if (kind !== 'normal' || rule) return undefined;
  const h = hash(`moment-${id}`);
  if (h % 6 !== 0) return undefined;
  const open = (Object.keys(MOMENT_FROM) as Moment[]).filter((m) => gully > 1 || local >= MOMENT_FROM[m]);
  return open.length ? open[Math.floor(h / 6) % open.length] : undefined;
}

/** One over, before the checker sets the target. */
export function makeRaw(gully: number, local: number, attempt = 0): OverDef {
  const id = (gully - 1) * GULLY_SIZE + local;
  const seed = hash(`gully-${gully}-${local}-${attempt}`);
  const r = rng(seed);
  const kind = kindOf(local);
  const df = difficulty(gully, local);
  const boost = kind === 'challenge' ? 0.12 : kind === 'boss' ? 0.22 : kind === 'finale' ? 0.3 : 0;
  const hard = Math.min(1, df.hard + boost);
  const bowler = kind === 'finale' ? anyBowler(FINAL_BOWLER) : kind === 'boss' ? anyBowler(BOSSES[(local / 100 - 1) % BOSSES.length]) : BOWLERS[Math.floor(r() * BOWLERS.length)];
  const shape = shapeOf(gully);
  const width = Math.round((df.width + shape.dw) * 10) / 10, half = width / 2, end = df.end + shape.de;
  const shape0 = shapeOf(gully);
  // in the monsoon the wet ball skids on after the bounce
  const deliveries = Array.from({ length: 6 }, () => bowl(bowler, r, hard, r() < 0.7))
    .map((d) => (shape0.wet ? { ...d, after: Math.round(Math.min(1.12, (d.after ?? 1) * 1.07) * 100) / 100 } : d));
  // windows: two on each side, a few more later in the gully
  const nWin = Math.max(0, 4 + Math.floor(hard * 3) + shape.dwin);
  const windows: LaneWindow[] = [];
  for (let i = 0; i < nWin; i++) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const from = 5 + ((i * 7 + Math.floor(r() * 5)) % Math.max(6, end - 9));
    windows.push({ side, from, to: from + 2, low: 1.1, high: 2.3 });
  }
  // kids fielding: two, then three
  const fielders: Fielder[] = Array.from({ length: hard > 0.45 ? 3 : 2 }, (_, i) => ({
    x: Math.round(((i % 2 ? 1 : -1) * (1 + r() * (half - 1.6))) * 10) / 10,
    y: Math.round((7 + i * 5 + r() * 4) * 10) / 10,
    name: NAMES[(local + i * 3) % NAMES.length],
  }));
  // things in the lane, once they have turned up
  const open = shape.objects.filter((k) => local >= OBJECT_FROM[k] || gully > 1);
  const objects: LaneObject[] = [];
  const nObj = open.length === 0 ? 0 : Math.floor(r() * Math.min(3, 1 + open.length * 0.6));
  for (let i = 0; i < nObj; i++) {
    const k = open[Math.floor(r() * open.length)];
    if (!objects.some((o) => o.kind === k)) objects.push(makeObject(k, r, half, end));
  }
  // a monsoon lane always has a puddle or two
  if (shape0.wet && !objects.some((o) => o.kind === 'puddle')) objects.push(makeObject('puddle', r, half, end));
  // a special rule: always on challenge overs once rules have turned up, sometimes on others
  const rules = (Object.keys(RULE_FROM) as Rule[]).filter((k) => local >= RULE_FROM[k] || gully > 1);
  let rule: Rule | undefined;
  if (rules.length && (kind === 'challenge' || (kind === 'normal' && r() < 0.15))) rule = rules[Math.floor(r() * rules.length)];
  if (rule === 'auntyWindow' && shape.dwin <= -3) rule = undefined;
  if (rule === 'auntyWindow') {
    // aunty's big window, low and wide, near the batter
    const side: -1 | 1 = r() < 0.5 ? -1 : 1, from = 3 + Math.floor(r() * 6);
    windows.push({ side, from, to: from + 3.5, low: 0.6, high: 2.8 });
  }
  // a gully moment on some ordinary overs. Chosen from the over's number only (not the
  // dice above), so every other part of the over stays exactly as it was.
  const moment = momentFor(id, local, gully, kind, rule);
  if (moment === 'freeHit') {
    const k = hash(`noball-${id}`) % (deliveries.length - 1);
    deliveries[k] = { ...deliveries[k], noBall: true };
    deliveries[k + 1] = { ...deliveries[k + 1], freeHit: true };
  }
  return {
    id, gully, seed, bowler: bowler.name, ball: bowler.ball, deliveries, target: 0, ...(moment ? { moment } : {}),
    window: Math.round((df.window - (kind === 'boss' || kind === 'finale' ? 0.01 : 0)) * 1000) / 1000,
    lane: { width, end, ...(shape.sideH ? { sideH: shape.sideH } : {}), ...(shape.endH ? { endH: shape.endH } : {}), ...(shape.ground ? { ground: shape.ground } : {}) },
    windows, fielders, kind, objects, rule,
  };
}

/**
 * Round 6: how often a decent real player (timing off by about 0.08 s)
 * should win over `id`. One smooth curve over all 10,000 overs, from nearly
 * always at the start to about one go in three at the end, with a small dip
 * for the challenge (every 10th), boss (every 100th) and final overs. No
 * walls: the next over is never much harder than the one before.
 */
export function wantRate(id: number, kind: OverKind): number {
  const p = Math.max(0, Math.min(1, (id - 1) / 9999));
  const base = 0.88 - 0.5 * Math.pow(p, 0.7);
  return base - (kind === 'challenge' ? 0.07 : kind === 'boss' ? 0.12 : kind === 'finale' ? 0.15 : 0);
}
/** A made over is kept only if a real player can win it at least this close to its wanted rate. */
export const RATE_SLACK = 0.2;

/** Sets the target so that a real player wins the over about as often as the curve wants (never above what the checker can be sure of). */
export function withTarget(o: OverDef): OverDef {
  return { ...o, target: targetForRate(o, wantRate(o.id, o.kind)) };
}
/** The target and how often a real player then wins, in one go. */
function fitted(o: OverDef): { over: OverDef; rate: number } {
  const runs = humanRuns(o);
  const want = wantRate(o.id, o.kind);
  const sorted = [...runs].sort((a, b) => b - a);
  const i = Math.max(0, Math.min(sorted.length - 1, Math.ceil(want * sorted.length) - 1));
  const target = Math.max(6, Math.min(safeTotal(o), sorted[i]));
  return { over: { ...o, target }, rate: runs.filter((x) => x >= target).length / runs.length };
}
/** Tries made overs in order from `from` and keeps the first that passes the checker and that a real player can win often enough. */
function firstGood(gully: number, local: number, from: number): { over: OverDef; attempt: number } | null {
  let best: { over: OverDef; attempt: number; rate: number } | null = null;
  for (let attempt = from; attempt < 20; attempt++) {
    const f = fitted(makeRaw(gully, local, attempt));
    if (!check(f.over).ok) continue;
    if (f.rate >= wantRate(f.over.id, f.over.kind) - RATE_SLACK) return { over: f.over, attempt };
    if (!best || f.rate > best.rate) best = { ...f, attempt };
  }
  return best;
}

/**
 * One over, checked. Overs whose first try isn't kept (it fails the checker,
 * or is too hard for a real player) use the seed table: a number from 1 up
 * means "start at that try"; a number below 0 means "no try is quite right,
 * use try (-n - 1), the closest", so the phone never searches.
 */
export function makeOver(gully: number, local: number): OverDef {
  const id = (gully - 1) * GULLY_SIZE + local;
  const skip = SEED_SKIPS[id] ?? 0;
  if (skip < 0) {
    const f = fitted(makeRaw(gully, local, -skip - 1));
    if (check(f.over).ok) return f.over;
  }
  const got = firstGood(gully, local, Math.max(0, skip)) ?? firstGood(gully, local, 0);
  if (!got) throw new Error(`Over ${id} could not be made`);
  return got.over;
}

/** The seed table's number for an over (see makeOver), for building the table. */
export function seedCode(gully: number, local: number): number {
  const got = firstGood(gully, local, 0);
  if (!got) return 0;
  const good = got.attempt >= 0 && fitted(makeRaw(gully, local, got.attempt)).rate >= wantRate(got.over.id, got.over.kind) - RATE_SLACK;
  return good ? got.attempt : -got.attempt - 1;
}
/** The first try that is kept (for older callers). */
export function firstPassing(gully: number, local: number): number {
  return firstGood(gully, local, 0)?.attempt ?? -1;
}

const IST = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
/** Today's key (India date; the day turns over at 6 AM). */
export function dailyKey(now = new Date()): string { return IST(now).toISOString().slice(0, 10); }
/** This week's key: the Monday (India date) it started on. */
export function weekKey(now = new Date()): string {
  const ist = IST(now);
  const day = (ist.getUTCDay() + 6) % 7;
  return new Date(ist.getTime() - day * 86400_000).toISOString().slice(0, 10);
}
/**
 * Sets the over's target so that a real player wins it about as often as
 * the middle of [lo, hi] (never above what the checker can be sure of, so
 * every over still passes the checker). Some overs are too hard for a real
 * player whatever the target, so up to 12 overs are tried, in a fixed order,
 * and the first that fits is used (or the closest).
 */
function fitOver(tries: Array<() => OverDef>, lo: number, hi: number): OverDef {
  let best: OverDef | null = null, bestGap = Infinity;
  for (const make of tries) {
    const o = make();
    const fitted = { ...o, target: Math.min(targetForRate(o, (lo + hi) / 2), safeTotal(o)) };
    const rate = humanWinRate(fitted);
    if (rate >= lo && rate <= hi) return fitted;
    const gap = rate < lo ? lo - rate : rate - hi;
    if (gap < bestGap) { bestGap = gap; best = fitted; }
  }
  return best!;
}
/** How many gullies to draw the daily and weekly overs from: the ones the player has opened (1 to 10). */
export const tierOf = (opened: number) => Math.max(1, Math.min(10, Math.floor(opened) || 1));
/** A decent player (timing off by about 0.08 s) should win today's super over this often. */
export const DAILY_RATE: [number, number] = [0.35, 0.7];
/** And this week's group challenge this often (harder, but never hopeless). */
export const WEEKLY_RATE: [number, number] = [0.15, 0.4];
/**
 * Today's super over: the same 6 balls for everyone in India today who has
 * the same gullies open. It comes from a gully you have opened, from the
 * early part of it, and is checked to be winnable by a real player, not
 * only with near-perfect timing.
 */
export function dailyOver(key = dailyKey(), opened = 1): OverDef {
  const tier = tierOf(opened);
  const h = hash(`gully-day-${key}-${tier}`);
  const gully = 1 + (h % tier);
  const tries = Array.from({ length: 12 }, (_, i) => () => {
    let local = 40 + (hash(`${h}-${i}`) % 220); if (local % 10 === 0) local += 1;
    return { ...makeOver(gully, local), id: 900_000 + ((h + i) % 1000), kind: 'normal' as const };
  });
  return fitOver(tries, DAILY_RATE[0], DAILY_RATE[1]);
}
/** This week's group challenge: a harder over for everyone with the same gullies open, still winnable by a real player. */
export function weeklyOver(key = weekKey(), opened = 1): OverDef {
  const tier = tierOf(opened);
  const h = hash(`gully-week-${key}-${tier}`);
  const gully = 1 + (h % tier);
  const tries = Array.from({ length: 12 }, (_, i) => () => {
    const local = 10 * (15 + (hash(`${h}-${i}`) % 45));
    return { ...makeOver(gully, local), id: 910_000 + ((h + i) % 1000), kind: 'challenge' as const };
  });
  return fitOver(tries, WEEKLY_RATE[0], WEEKLY_RATE[1]);
}

/** Round 2: how many balls one nets session has before it starts again. */
export const NETS_BALLS = 60;
/**
 * The practice nets: the housing society lane with no target and no
 * wickets, and a long run of easy-to-middling balls from the different
 * bowling styles, so you can learn the timing. Nothing is saved or scored.
 */
export function netsOver(seed = 1): OverDef {
  const base = makeRaw(1, 20 + (seed % 60));
  const r = rng(hash(`gully-nets-${seed}`));
  const deliveries = Array.from({ length: NETS_BALLS }, (_, i) => bowl(BOWLERS[Math.floor(i / 6) % BOWLERS.length], r, 0.15 + (i % 6) * 0.03, r() < 0.6));
  return { ...base, id: 990_000 + (seed % 1000), deliveries, target: 999, objects: [], rule: undefined, kind: 'normal', window: Math.max(base.window, 0.22) };
}
/** A decent player should win the weekend league over about this often. */
export const LEAGUE_RATE: [number, number] = [0.3, 0.55];
/**
 * Round 6: the weekend Gully League over. One over for EVERYONE this
 * weekend, whatever gullies they have opened (so a friends' table is fair),
 * from the first three gullies, checked to be winnable by a real player.
 */
export function leagueOver(key = weekKey()): OverDef {
  const h = hash(`gully-league-${key}`);
  const tries = Array.from({ length: 12 }, (_, i) => () => {
    const hi = hash(`${h}-${i}`);
    const gully = 1 + (hi % 3);
    let local = 200 + (Math.floor(hi / 3) % 500); if (local % 10 === 0) local += 1;
    return { ...makeOver(gully, local), id: 920_000 + ((h + i) % 1000), kind: 'normal' as const };
  });
  return fitOver(tries, LEAGUE_RATE[0], LEAGUE_RATE[1]);
}
