/**
 * UPI Scam Buster — the round maker. Every round (1 to 10,000) is made from
 * its number and a seed, so it is the same on every phone. Each world has
 * 1,000 rounds that get harder slowly:
 * - more messages in the 30 seconds (5 at first, up to 10);
 * - new tricks join the world every few rounds (a pattern's from_round);
 * - "Check first" is offered from round 20 of each world;
 * - from world 2 on, older worlds' messages mix in too.
 * Every 10th round is a challenge (mixed tricks, the clock never waits), every
 * 100th a long con (one chat thread judged message by message), and round
 * 1,000 of a world is its finale. The checker (checker.ts) proves every round
 * is fair; a round that fails is made again from the next seed.
 */
import { fillVars, MIX_FROM, mixesSender, pattern, wordings, worldCons, worldPatterns, type Item, type Pattern } from './content';
export { fromNumber, MIX_FROM, mixesSender } from './content';
import { check } from './checker';
import { hash, rng } from './rng';
import { MAX_ITEMS, type RoundDef, type RoundKind } from './sim';

export const WORLD_SIZE = 1_000;
/** "Check first" is offered from this round of every world. */
export const CHECK_FROM = 20;



/** How hard a round is, 0 to 1: grows through each world, and each world starts a little harder than the last. */
export function difficulty(world: number, local: number): number {
  return Math.min(1, (world - 1) * 0.05 + (local / WORLD_SIZE) * 0.6 + ((local % 100) / 100) * 0.08);
}

/** The patterns a round can use: its world's (as far as this round), plus older worlds' from world 2 on. */
export function poolFor(world: number, local: number, mixed: boolean): { own: Pattern[]; older: Pattern[] } {
  const ok = (p: Pattern) => (p.from_round ?? 1) <= local;
  const own = worldPatterns(world).filter(ok);
  const older: Pattern[] = [];
  for (let w = 1; w < world; w++) older.push(...worldPatterns(w));
  return mixed ? { own: [...own, ...older], older: [] } : { own, older };
}

const shuffle = <T,>(xs: T[], r: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Makes round `local` (1 to 1,000) of a world from a seed, without checking it. */
export function makeRaw(world: number, local: number, seed: number): RoundDef {
  const r = rng(seed * 7919 + world * 104729 + local);
  const d = difficulty(world, local);
  const kind: RoundKind = local === WORLD_SIZE ? 'finale' : local % 100 === 0 ? 'boss' : local % 10 === 0 ? 'challenge' : 'normal';
  const id = (world - 1) * WORLD_SIZE + local;
  const checkOn = local >= CHECK_FROM;
  // each message also picks one of its wordings (round 3), so the same trick reads differently
  const item = (p: Pattern): Item => { const vars = fillVars(r); return { pid: p.id, vars: { ...vars, v: String(Math.floor(r() * wordings(p))) } }; };

  if (kind === 'boss') {
    const cons = worldCons(world);
    const con = cons[Math.floor(local / 100) % Math.max(1, cons.length)] ?? [];
    // one set of names for the whole thread, so it reads as one conversation
    const vars = fillVars(r);
    return { id, world, seed, items: con.map((p) => ({ pid: p.id, vars })), time: 40, kind, check: checkOn, thread: true };
  }

  const count = Math.min(MAX_ITEMS, kind === 'finale' ? 12 : 5 + Math.floor(d * 5.5) + (kind === 'challenge' ? 1 : 0));
  const { own, older } = poolFor(world, local, kind !== 'normal');
  const usable = (p: Pattern) => checkOn || p.verdict !== 'check';
  const safes = shuffle([...own, ...older].filter((p) => p.verdict === 'safe'), r);
  const ownScams = shuffle(own.filter((p) => p.verdict !== 'safe' && usable(p)), r);
  const olderScams = shuffle(older.filter((p) => p.verdict !== 'safe' && usable(p)), r);
  // about 35 to 45 in every 100 are safe, so players learn not to fear every message
  const nSafe = Math.max(1, Math.round(count * (0.35 + r() * 0.1)));
  const picked: Pattern[] = [];
  for (let i = 0; i < nSafe && i < safes.length; i++) picked.push(safes[i]);
  // the rest: mostly this world's tricks, some older ones (3 in 10) from world 2 on
  const scams = olderScams.length ? [] as Pattern[] : ownScams;
  if (olderScams.length) {
    let a = 0, b = 0;
    while (scams.length < ownScams.length + olderScams.length) {
      const fromOlder = (r() < 0.3 && b < olderScams.length) || a >= ownScams.length;
      scams.push(fromOlder ? olderScams[b++] : ownScams[a++]);
    }
  }
  for (let i = 0; picked.length < count && i < scams.length; i++) picked.push(scams[i]);
  // the sender line alone must not give the answer: swap one message for one whose sender breaks the habit
  if (local >= MIX_FROM && !picked.some(mixesSender)) {
    const spare = shuffle([...own, ...older].filter((p) => mixesSender(p) && usable(p) && !picked.includes(p)), r);
    const swap = spare[0];
    if (swap) {
      const at = picked.findIndex((p) => (p.verdict === 'safe') === (swap.verdict === 'safe'));
      if (at >= 0) picked[at] = swap;
    }
  }
  return {
    id, world, seed, items: shuffle(picked, r).map(item),
    time: kind === 'finale' ? 45 : kind === 'challenge' ? 30 : 30,
    kind, check: checkOn,
  };
}

/** Round `local` of a world: the first seed that passes the checker. */
export function makeRound(world: number, local: number): RoundDef {
  for (let s = 1; s < 30; s++) {
    const round = makeRaw(world, local, s);
    if (check(round).ok) return round;
  }
  return makeRaw(world, local, 1);
}

// ---------------------------------------------------------------- replays

/**
 * A replay of a round: the same messages (so it is just as hard), in a new
 * order, with new names, amounts and wordings, so trying again means reading
 * again, not remembering. A long con keeps its order and one set of names.
 */
export function replayRound(round: RoundDef, n: number): RoundDef {
  if (n <= 0) return round;
  const r = rng(round.seed * 7919 + round.id * 31 + n * 104729);
  if (round.thread) {
    const vars = fillVars(r);
    return { ...round, items: round.items.map((it) => ({ pid: it.pid, vars: { ...vars, v: it.vars.v ?? '0' } })) };
  }
  const items = shuffle(round.items, r).map((it) => {
    const vars = fillVars(r);
    return { pid: it.pid, vars: { ...vars, v: String(Math.floor(r() * wordings(pattern(it.pid)))) } };
  });
  return { ...round, items };
}

// ---------------------------------------------------------------- daily and weekly

const IST = (now: Date) => new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
/** Today's key (India date; the day changes at 6 AM IST). */
export function dailyKey(now = new Date()): string { return IST(now).toISOString().slice(0, 10); }
/** This week's key: the Monday (India date) it started on. */
export function weekKey(now = new Date()): string {
  const ist = IST(now);
  const day = (ist.getUTCDay() + 6) % 7;
  return new Date(ist.getTime() - day * 86400_000).toISOString().slice(0, 10);
}

/** Today's round: the same for everyone in India today, of middling difficulty, from the worlds made so far. */
export function dailyRound(key = dailyKey(), worlds = 1): RoundDef {
  const h = hash(`scam-day-${key}`);
  let local = 120 + (h % 700); if (local % 10 === 0) local += 1;
  const world = 1 + (h % Math.max(1, worlds));
  const round = makeRound(world, local);
  return { ...round, id: 900_000 + (h % 1000), kind: 'normal' };
}

/** This week's family challenge: a hard mixed round for everyone this week. */
export function weeklyRound(key = weekKey(), worlds = 1): RoundDef {
  const h = hash(`scam-week-${key}`);
  const world = 1 + (h % Math.max(1, worlds));
  const local = 10 * (40 + (h % 50));
  const round = makeRound(world, local);
  return { ...round, id: 910_000 + (h % 1000), kind: 'challenge' };
}
