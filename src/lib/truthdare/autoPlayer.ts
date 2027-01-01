/**
 * Human-like test player for Truth or Dare levels: picks a dare most of the
 * time (a truth when it needs safe points or hearts are low), and plays each
 * challenge like a person — finds the odd emoji in ~1–2 s, recalls short emoji rows
 * well and long ones less, answers quick-fire questions in ~2 s (sometimes
 * wrong), reacts in 300–450 ms, unscrambles shorter words more reliably.
 * Chickens out of a dare only when one more failed dare would end the level.
 */
import { chLetter, chPick, chTap, choose, chicken, done, hash, newGame, rng, scoreOf, starsFor, tick, type Challenge, type SoloPack, type State } from './engine';
import type { P } from './bank';

/** One step of a person playing the challenge on screen (call every 0.05 s of game time). */
export function playChallenge(c: Challenge, r: () => number, plan: Record<string, number>) {
  if (c.done || c.t < 0) return;
  if (plan.rate === undefined) {
    plan.rate = 0;                                   // marks the plan as set up
    plan.slip = r();                                 // memory/quick/scramble: where (if anywhere) the slip happens
    plan.react = 0.28 + r() * 0.2;                   // reaction seconds
    plan.next = 0;
  }
  if (c.type === 'spot') {
    // Looks for 0.8–2 s per grid (longer for big grids), and now and then taps a wrong cell.
    if (plan.next === 0) { plan.next = c.t + 0.8 + r() * 0.6 + c.grids![0].length * 0.04; return; }
    if (c.t < plan.next) return;
    const right = c.odds![c.gi!], size = c.grids![c.gi!].length;
    chPick(c, r() < 0.975 ? right : (right + 1) % size);
    plan.next = c.t + 0.8 + r() * 0.6 + size * 0.04;
    return;
  }
  if (c.type === 'reaction') { if (c.t >= c.greenAt! + plan.react) { chTap(c); plan.react = 0.28 + r() * 0.2; } return; }
  if (c.type === 'memory') {
    if (c.hold && c.t >= c.showFor! - 0.01) { c.hold = false; return; }
    if (c.t < c.showFor! + 0.6 || c.t < plan.next) return;
    const k = c.picks!.length, len = c.seq!.length;
    const pOk = Math.pow(0.985 - 0.012 * len, 1);
    const right = c.options!.indexOf(c.seq![k]);
    chPick(c, r() < pOk ? right : (right + 1) % c.options!.length);
    plan.next = c.t + 0.5 + r() * 0.4;
    return;
  }
  if (c.type === 'quick') {
    if (c.t < plan.next) return;
    if (plan.next === 0) { plan.next = c.t + 1.4 + r() * 1.4; return; }
    const q = c.qs![c.qi!];
    chPick(c, r() < 0.93 ? q.ans : (q.ans + 1) % 4);
    plan.next = c.t + 1.4 + r() * 1.4;
    return;
  }
  if (c.type === 'scramble') {
    const len = c.word!.length;
    if (plan.solveAt === undefined) plan.solveAt = r() < 0.97 - 0.045 * Math.max(0, len - 5) ? 3 + len * (0.9 + r() * 0.9) : 1e9;
    if (c.t < plan.solveAt || c.slots!.length) return;
    const used = new Set<number>();
    for (const ch of c.word!) { const i = c.letters!.findIndex((x, k) => x === ch && !used.has(k)); used.add(i); chLetter(c, i); }
  }
}

export function playOut(s: State, bank: P[], r: () => number) {
  let plan: Record<string, number> = {}, lastTurn = -1, g = 0;
  while (!(s.phase === 'won' || s.phase === 'lost' || s.phase === 'over') && g++ < 200000) {
    if (s.turn !== lastTurn) { lastTurn = s.turn; plan = {}; }
    if (s.phase === 'choose' && s.who === 0 && s.t >= 1.2) {
      const safe = s.hearts <= 1 && s.cfg.goal === 'score';
      choose(s, 0, safe ? 'T' : r() < 0.9 ? 'D' : 'T', bank);
      continue;
    }
    if (s.phase === 'truth' && s.t >= 4) { done(s, 0); continue; }
    if (s.phase === 'dare' && s.ch) {
      if (s.hearts <= 1 && s.skips > 0 && s.ch.t < 0 && r() < 0.15) { chicken(s, 0); continue; }
      playChallenge(s.ch, r, plan);
    }
    tick(s, 0.05, bank);
  }
}

export function playLevel(level: number, bank: P[], maxAttempts = 5, pack: SoloPack = 'mixed') {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a, 'You', pack);
    playOut(s, bank, rng(hash(level, a, 31)));
    last = s;
    if (s.phase === 'won') return { won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), state: s };
  }
  return { won: false, attempts: maxAttempts, stars: 0, score: last ? scoreOf(last) : 0, state: last! };
}
